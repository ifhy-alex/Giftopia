import type { VercelRequest, VercelResponse } from '@vercel/node';
import { updateWishSchema } from '../../lib/validation.js';
import { enforceSameOriginCors, getRequestBody, handleApiError } from '../_lib/http.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['PUT', 'OPTIONS'])) {
    return;
  }

  try {
    const { token, wish } = updateWishSchema.parse(getRequestBody(req));
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('participants')
      .update({ wish })
      .eq('token', token)
      .select('id, wish')
      .maybeSingle();

    if (error) {
      throw new Error('No se pudo guardar el regalo deseado.');
    }

    if (!data) {
      res.status(404).json({ error: 'Enlace personal no encontrado.' });
      return;
    }

    res.status(200).json({ ok: true, wish: data.wish });
  } catch (err) {
    handleApiError(res, err);
  }
}
