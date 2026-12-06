import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../lib/claim-service.js';
import { clearParticipantSessionCookie, getParticipantSessionToken } from './_lib/auth.js';
import { enforceSameOriginCors, handleApiError } from './_lib/http.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'DELETE', 'OPTIONS'])) {
    return;
  }

  try {
    if (req.method === 'DELETE') {
      clearParticipantSessionCookie(req, res);
      res.status(200).json({ ok: true });
      return;
    }

    // SEGURIDAD: Ignorar cualquier participantId en query/body; identificar SOLO por cookie.
    const sessionToken = getParticipantSessionToken(req);
    const supabase = getSupabaseAdmin();
    const service = createClaimService(createSupabaseClaimStore(supabase));

    const me = await service.getMe(sessionToken);
    res.status(200).json(me);
  } catch (err) {
    handleApiError(res, err);
  }
}
