import { describe, expect, it } from 'vitest';
import {
  ClaimServiceError,
  MAX_RECOVERY_ATTEMPTS,
  RECOVERY_WINDOW_MS,
  createClaimService,
  createInMemoryClaimStore,
} from './claim-service.js';
import { RECOVERY_ALPHABET, sha256Hex } from './crypto-tokens.js';

const ID_ELIDA = '11111111-1111-4111-8111-111111111111';
const ID_KATTIA = '22222222-2222-4222-8222-222222222222';
const ID_ANDREA = '33333333-3333-4333-8333-333333333333';

function setupTestService() {
  const store = createInMemoryClaimStore({
    participants: [
      { id: ID_ELIDA, name: 'Elida', wish: 'Orquídeas', wishUpdatedAt: '2026-12-01T10:00:00.000Z' },
      { id: ID_KATTIA, name: 'Kattia', wish: '', wishUpdatedAt: null },
      {
        id: ID_ANDREA,
        name: 'Andrea',
        wish: 'Café en grano',
        wishUpdatedAt: '2026-12-02T12:00:00.000Z',
      },
    ],
    settings: {
      budgetMin: 10000,
      budgetMax: 15000,
      currency: 'CRC',
      drawnAt: '2026-12-05T18:00:00.000Z',
    },
    assignments: [
      { giverId: ID_ELIDA, receiverId: ID_ANDREA },
      { giverId: ID_ANDREA, receiverId: ID_KATTIA },
      { giverId: ID_KATTIA, receiverId: ID_ELIDA },
    ],
  });

  return { store, service: createClaimService(store) };
}

describe('claim, recovery, rate-limiting & /me isolation', () => {
  it('genera token de 32 bytes y código de 6 caracteres sin ambiguos, guardando solo hashes SHA-256', async () => {
    const { store, service } = setupTestService();
    const res = await service.claim(ID_ELIDA);

    expect(res.participantName).toBe('Elida');
    expect(res.recoveryCode).toHaveLength(6);
    for (const ch of res.recoveryCode) {
      expect(RECOVERY_ALPHABET.includes(ch)).toBe(true);
      expect(['0', 'O', '1', 'I', 'L']).not.toContain(ch);
    }

    // 32 bytes en base64url = 43 caracteres
    expect(Buffer.from(res.sessionToken, 'base64url').byteLength).toBe(32);

    const saved = await store.getClaimByParticipantId(ID_ELIDA);
    expect(saved).not.toBeNull();
    expect(saved?.tokenHash).not.toBe(res.sessionToken);
    expect(saved?.recoveryHash).not.toBe(res.recoveryCode);
    expect(saved?.tokenHash).toBe(sha256Hex(res.sessionToken));
    expect(saved?.recoveryHash).toBe(sha256Hex(res.recoveryCode));
  });

  it('rechaza un segundo claim del mismo nombre con 409 (incluso en paralelo)', async () => {
    const { service } = setupTestService();

    const outcomes = await Promise.allSettled([
      service.claim(ID_ELIDA),
      service.claim(ID_ELIDA),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const err = (rejected[0] as PromiseRejectedResult).reason;
    expect(err).toBeInstanceOf(ClaimServiceError);
    expect((err as ClaimServiceError).status).toBe(409);

    // Un intento subsecuente también recibe 409
    await expect(service.claim(ID_ELIDA)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('rechaza código de recuperación incorrecto con 401', async () => {
    const { service } = setupTestService();
    const claimed = await service.claim(ID_ELIDA);

    const wrongCode = claimed.recoveryCode === 'ABCDEF' ? '234567' : 'ABCDEF';

    await expect(service.recover(ID_ELIDA, wrongCode)).rejects.toMatchObject({
      status: 401,
    });
  });

  it('activa el rate limit tras 5 intentos fallidos en 15 min (429) y desbloquea al pasar la ventana', async () => {
    const { service } = setupTestService();
    const t0 = new Date('2026-12-05T12:00:00.000Z');
    const claimed = await service.claim(ID_ELIDA, t0);
    const wrongCode = claimed.recoveryCode === 'ABCDEF' ? '234567' : 'ABCDEF';

    for (let i = 0; i < MAX_RECOVERY_ATTEMPTS; i += 1) {
      const attemptTime = new Date(t0.getTime() + i * 10_000);
      await expect(service.recover(ID_ELIDA, wrongCode, attemptTime)).rejects.toMatchObject({
        status: 401,
      });
    }

    // El 6.º intento dentro de los 15 minutos es bloqueado con 429, incluso con el código correcto
    const blockedTime = new Date(t0.getTime() + 60_000);
    await expect(
      service.recover(ID_ELIDA, claimed.recoveryCode, blockedTime),
    ).rejects.toMatchObject({
      status: 429,
    });

    // Pasados los 15 minutos desde los intentos anteriores, vuelve a permitir recuperar
    const afterWindow = new Date(t0.getTime() + RECOVERY_WINDOW_MS + 60_000);
    const recovered = await service.recover(ID_ELIDA, claimed.recoveryCode, afterWindow);
    expect(recovered.participantId).toBe(ID_ELIDA);
    expect(recovered.sessionToken).toBeTruthy();
  });

  it('permite recuperar con el código correcto y mantiene válidas las sesiones anteriores', async () => {
    const { service } = setupTestService();
    const browser1 = await service.claim(ID_ELIDA);

    // Acepta minúsculas y guiones/espacios al normalizar
    const formattedCode = `${browser1.recoveryCode.slice(0, 3).toLowerCase()}-${browser1.recoveryCode.slice(3).toLowerCase()}`;
    const browser2 = await service.recover(ID_ELIDA, formattedCode);

    expect(browser2.sessionToken).not.toBe(browser1.sessionToken);

    // Ambos navegadores pueden consultar /me simultáneamente
    const meFromBrowser1 = await service.getMe(browser1.sessionToken);
    const meFromBrowser2 = await service.getMe(browser2.sessionToken);

    expect(meFromBrowser1.id).toBe(ID_ELIDA);
    expect(meFromBrowser2.id).toBe(ID_ELIDA);
  });

  it('/me nunca devuelve datos de otra persona ni acepta sesiones ajenas o liberadas', async () => {
    const { service } = setupTestService();
    const elida = await service.claim(ID_ELIDA);
    const kattia = await service.claim(ID_KATTIA);

    // Sin cookie o con token inventado -> 401
    await expect(service.getMe(null)).rejects.toMatchObject({ status: 401 });
    await expect(service.getMe('token-falso-inventado-de-mas-de-16-chars')).rejects.toMatchObject({
      status: 401,
    });

    // La sesión de Elida devuelve SOLO a Elida y su destinataria asignada (Andrea), nunca Kattia
    const meElida = await service.getMe(elida.sessionToken);
    expect(meElida.id).toBe(ID_ELIDA);
    expect(meElida.name).toBe('Elida');
    expect(meElida.wish).toBe('Orquídeas');
    expect(meElida.recipient?.name).toBe('Andrea');
    expect(meElida.recipient?.wish).toBe('Café en grano');

    // La sesión de Kattia devuelve SOLO a Kattia y su destinataria (Elida)
    const meKattia = await service.getMe(kattia.sessionToken);
    expect(meKattia.id).toBe(ID_KATTIA);
    expect(meKattia.name).toBe('Kattia');
    expect(meKattia.recipient?.name).toBe('Elida');

    // Actualizar el deseo con la cookie de Kattia modifica SOLO a Kattia, nunca a Elida
    await service.updateMyWish(kattia.sessionToken, 'Un bolso verde');
    const afterElida = await service.getMe(elida.sessionToken);
    const afterKattia = await service.getMe(kattia.sessionToken);
    expect(afterElida.wish).toBe('Orquídeas');
    expect(afterKattia.wish).toBe('Un bolso verde');

    // Si el admin libera a Kattia, su sesión queda invalidada de inmediato
    await service.release(ID_KATTIA);
    await expect(service.getMe(kattia.sessionToken)).rejects.toMatchObject({ status: 401 });
  });
});
