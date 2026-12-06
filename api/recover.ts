import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../lib/claim-service.js';
import { recoverSchema } from '../lib/validation.js';
import { encryptRecoveryCode, updateParticipantPrivateState } from '../lib/wish-storage.js';
import { setParticipantSessionCookie } from './_lib/auth.js';
import { enforceSameOriginCors, getRequestBody, handleApiError } from './_lib/http.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['POST', 'OPTIONS'])) {
    return;
  }

  try {
    const { participantId, code } = recoverSchema.parse(getRequestBody(req));
    const supabase = getSupabaseAdmin();
    const service = createClaimService(createSupabaseClaimStore(supabase));

    const result = await service.recover(participantId, code);
    await updateParticipantPrivateState(supabase, result.participantId, {
      encryptedCode: encryptRecoveryCode(code),
    }).catch(() => {});

    setParticipantSessionCookie(req, res, result.sessionToken);

    res.status(200).json({
      ok: true,
      participantId: result.participantId,
      participantName: result.participantName,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
