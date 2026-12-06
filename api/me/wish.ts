import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  ClaimServiceError,
  createClaimService,
  createSupabaseClaimStore,
} from '../../lib/claim-service.js';
import {
  deleteWishImageSchema,
  updateMyWishSchema,
  uploadWishImageSchema,
} from '../../lib/validation.js';
import {
  deleteParticipantImage,
  downloadParticipantImage,
  uploadParticipantImage,
} from '../../lib/wish-storage.js';
import { getParticipantSessionToken } from '../_lib/auth.js';
import { enforceSameOriginCors, getRequestBody, handleApiError } from '../_lib/http.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'PUT', 'POST', 'DELETE', 'OPTIONS'])) {
    return;
  }

  try {
    // SEGURIDAD: Identificar a la persona SOLO por la cookie httpOnly de sesión.
    const sessionToken = getParticipantSessionToken(req);
    const supabase = getSupabaseAdmin();
    const store = createSupabaseClaimStore(supabase);
    const service = createClaimService(store);

    // 1. GET /api/me/wish?slot=self|recipient&img=<fileName> -> stream privado de imagen
    if (req.method === 'GET') {
      const me = await service.getMe(sessionToken);
      const slot = typeof req.query.slot === 'string' ? req.query.slot : '';
      const img = typeof req.query.img === 'string' ? req.query.img : '';

      let targetParticipantId: string | null = null;
      if (slot === 'self') {
        targetParticipantId = me.id;
      } else if (slot === 'recipient' && me.drawn) {
        targetParticipantId = await store.getAssignedReceiverId(me.id);
      }

      if (!targetParticipantId) {
        res.status(403).json({ error: 'Acceso denegado a esta imagen.' });
        return;
      }

      const file = await downloadParticipantImage(supabase, targetParticipantId, img);
      if (!file) {
        res.status(404).json({ error: 'Imagen no encontrada.' });
        return;
      }

      res.setHeader('Content-Type', file.contentType);
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.status(200).send(file.buffer);
      return;
    }

    // 2. PUT /api/me/wish -> guardar texto del deseo
    if (req.method === 'PUT') {
      const { wish } = updateMyWishSchema.parse(getRequestBody(req));
      const updated = await service.updateMyWish(sessionToken, wish);
      res.status(200).json(updated);
      return;
    }

    // 3. POST /api/me/wish -> subir imagen de referencia del regalo
    if (req.method === 'POST') {
      const me = await service.getMe(sessionToken);
      const { dataUrl } = uploadWishImageSchema.parse(getRequestBody(req));

      let fileName: string;
      try {
        fileName = await uploadParticipantImage(supabase, me.id, dataUrl);
      } catch (uploadErr) {
        throw new ClaimServiceError(
          400,
          uploadErr instanceof Error ? uploadErr.message : 'No se pudo subir la imagen.',
        );
      }

      const nowIso = new Date().toISOString();
      await supabase
        .from('participants')
        .update({ wish_updated_at: nowIso })
        .eq('id', me.id);

      res.status(200).json({
        ok: true,
        fileName,
        url: `/api/me/wish?slot=self&img=${encodeURIComponent(fileName)}`,
        wishUpdatedAt: nowIso,
      });
      return;
    }

    // 4. DELETE /api/me/wish -> borrar imagen propia
    if (req.method === 'DELETE') {
      const me = await service.getMe(sessionToken);
      const body = getRequestBody(req) as Record<string, unknown> | null;
      const { fileName } = deleteWishImageSchema.parse({
        fileName: typeof req.query.fileName === 'string' ? req.query.fileName : body?.fileName,
      });

      await deleteParticipantImage(supabase, me.id, fileName);

      const nowIso = new Date().toISOString();
      await supabase
        .from('participants')
        .update({ wish_updated_at: nowIso })
        .eq('id', me.id);

      res.status(200).json({ ok: true, wishUpdatedAt: nowIso });
      return;
    }
  } catch (err) {
    handleApiError(res, err);
  }
}
