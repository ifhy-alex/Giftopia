import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../lib/claim-service.js';
import {
  decryptRecoveryCode,
  encryptRecoveryCode,
  getEventMetadata,
  getParticipantPrivateState,
  listParticipantImages,
  updateParticipantPrivateState,
  type ParticipantPrivateState,
} from '../lib/wish-storage.js';
import { clearParticipantSessionCookie, getParticipantSessionToken } from './_lib/auth.js';
import { enforceSameOriginCors, handleApiError } from './_lib/http.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'POST', 'DELETE', 'OPTIONS'])) {
    return;
  }

  try {
    if (req.method === 'DELETE') {
      clearParticipantSessionCookie(req, res);
      res.status(200).json({ ok: true });
      return;
    }

    // SEGURIDAD: Identificar únicamente por la cookie httpOnly de sesión.
    const sessionToken = getParticipantSessionToken(req);
    const supabase = getSupabaseAdmin();
    const store = createSupabaseClaimStore(supabase);
    const service = createClaimService(store);

    // POST /api/me -> marcar el sobre como abierto permanentemente
    if (req.method === 'POST') {
      const me = await service.getMe(sessionToken);
      const openedAt = new Date().toISOString();
      await updateParticipantPrivateState(supabase, me.id, {
        envelopeOpenedAt: openedAt,
      });
      res.status(200).json({ ok: true, envelopeOpened: true });
      return;
    }

    const [me, eventMeta] = await Promise.all([
      service.getMe(sessionToken),
      getEventMetadata(supabase).catch(() => ({
        eventDate: '2026-12-24',
        eventLabel: 'Intercambio de Navidad',
      })),
    ]);

    const [myFiles, allParticipantsRes, myExclusionsRes, pState] = await Promise.all([
      listParticipantImages(supabase, me.id).catch(() => []),
      supabase.from('participants').select('id, name'),
      supabase.from('exclusions').select('receiver_id').eq('giver_id', me.id),
      getParticipantPrivateState(supabase, me.id).catch((): ParticipantPrivateState => ({})),
    ]);

    // Obtener (o autogenerar para reclamos previos) el código de recuperación cifrado del dueño
    let recoveryCode = pState.encryptedCode
      ? decryptRecoveryCode(pState.encryptedCode)
      : null;

    if (!recoveryCode) {
      try {
        const regen = await service.regenerateCode(me.id);
        recoveryCode = regen.recoveryCode;
        await updateParticipantPrivateState(supabase, me.id, {
          encryptedCode: encryptRecoveryCode(recoveryCode),
        });
      } catch {
        recoveryCode = null;
      }
    }

    const excludedReceiverIds = new Set(
      (myExclusionsRes.data ?? []).map((e) => e.receiver_id),
    );
    const possibleRecipients = (allParticipantsRes.data ?? [])
      .filter((p) => p.id !== me.id && !excludedReceiverIds.has(p.id))
      .map((p) => p.name);

    const wishImages = myFiles.map((fileName) => ({
      fileName,
      url: `/api/me/wish?slot=self&img=${encodeURIComponent(fileName)}`,
    }));

    let recipientImages: Array<{ fileName: string; url: string }> = [];
    if (me.drawn && me.recipient) {
      const receiverId = await store.getAssignedReceiverId(me.id);
      if (receiverId) {
        const recFiles = await listParticipantImages(supabase, receiverId).catch(() => []);
        recipientImages = recFiles.map((fileName) => ({
          fileName,
          url: `/api/me/wish?slot=recipient&img=${encodeURIComponent(fileName)}`,
        }));
      }
    }

    res.status(200).json({
      ...me,
      recoveryCode,
      envelopeOpened: Boolean(me.drawn && pState.envelopeOpenedAt),
      wishImages,
      eventDate: eventMeta.eventDate,
      eventLabel: eventMeta.eventLabel,
      possibleRecipients,
      recipient: me.recipient
        ? {
            ...me.recipient,
            wishImages: recipientImages,
          }
        : null,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
