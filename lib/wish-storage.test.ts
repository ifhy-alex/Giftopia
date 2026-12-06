import { describe, expect, it } from 'vitest';
import { getEventCountdownEs } from './format.js';
import { tokenizeTextWithUrls } from './linkify.js';
import {
  decryptRecoveryCode,
  encryptRecoveryCode,
  isValidImageFileName,
  parseImageDataUrl,
} from './wish-storage.js';

describe('wish-storage & countdown helpers', () => {
  it('calcula correctamente los días restantes hasta el 24 de diciembre', () => {
    const info = getEventCountdownEs('2026-12-24', new Date(2026, 11, 5, 14, 0, 0));
    expect(info.daysLeft).toBe(19);
    expect(info.badgeText).toBe('Faltan 19 días');

    const dayOf = getEventCountdownEs('2026-12-24', new Date(2026, 11, 24, 9, 0, 0));
    expect(dayOf.daysLeft).toBe(0);
    expect(dayOf.badgeText).toBe('¡Es hoy!');
  });

  it('valida nombres de imagen seguros y bloquea path traversal', () => {
    expect(isValidImageFileName('11111111-1111-4111-8111-111111111111.webp')).toBe(true);
    expect(isValidImageFileName('../secret.webp')).toBe(false);
    expect(isValidImageFileName('script.svg')).toBe(false);
  });

  it('valida magic bytes reales de PNG y rechaza datos falsos', () => {
    // Cabecera PNG válida de 40 bytes
    const pngBuf = Buffer.alloc(40, 0);
    pngBuf[0] = 0x89;
    pngBuf[1] = 0x50;
    pngBuf[2] = 0x4e;
    pngBuf[3] = 0x47;
    const validDataUrl = `data:image/png;base64,${pngBuf.toString('base64')}`;

    const parsed = parseImageDataUrl(validDataUrl);
    expect(parsed.mime).toBe('image/png');
    expect(parsed.ext).toBe('png');

    // Mismo base64 pero sin magic bytes de imagen real
    const fakeBuf = Buffer.alloc(40, 0x41);
    const fakeDataUrl = `data:image/png;base64,${fakeBuf.toString('base64')}`;
    expect(() => parseImageDataUrl(fakeDataUrl)).toThrow();
  });

  it('separa URLs limpias sin absorber comillas rectas, tipográficas ni signos finales', () => {
    const tokens = tokenizeTextWithUrls(
      'Quiero esto “https://ejemplo.com/regalo?id=1” o "https://tienda.cr/item" o https://otro.cr/x.',
    );
    const urls = tokens.filter((t) => t.type === 'url');
    expect(urls).toHaveLength(3);
    expect(urls[0]).toMatchObject({ url: 'https://ejemplo.com/regalo?id=1', trailing: '' });
    expect(urls[1]).toMatchObject({ url: 'https://tienda.cr/item', trailing: '' });
    expect(urls[2]).toMatchObject({ url: 'https://otro.cr/x', trailing: '.' });
  });

  it('cifra y descifra el código de recuperación con AES-256-GCM', () => {
    const enc = encryptRecoveryCode('7K9M3P');
    expect(enc).not.toContain('7K9M3P');
    expect(decryptRecoveryCode(enc)).toBe('7K9M3P');
    expect(decryptRecoveryCode('corrupt.payload.here')).toBeNull();
  });
});
