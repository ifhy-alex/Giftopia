import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../../lib/claim-service.js';
import { updateMyWishSchema } from '../../lib/validation.js';
import { getParticipantSessionToken } from '../_lib/auth.js';
import { enforceSameOriginCors, getRequestBody, handleApiError } from '../_lib/http.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['PUT', 'OPTIONS'])) {
    return;
  }

  try {
    // SEGURIDAD: Identificar a la persona SOLO por la cookie httpOnly de sesión.
    const sessionToken = getParticipantSessionToken(req);
    const { wish } = updateMyWishSchema.parse(getRequestBody(req));

    const supabase = getSupabaseAdmin();
    const service = createClaimService(createSupabaseClaimStore(supabase));

    const updated = await service.updateMyWish(sessionToken, wish);
    res.status(200).json(updated);
  } catch (err) {
    handleApiError(res, err);
  }
}
