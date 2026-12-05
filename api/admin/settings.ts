import type { VercelRequest, VercelResponse } from '@vercel/node';
import { updateSettingsSchema } from '../../lib/validation.ts';
import {
  enforceSameOriginCors,
  getRequestBody,
  handleApiError,
  requireAdmin,
} from '../_lib/http.ts';
import { getSupabaseAdmin } from '../_lib/supabase.ts';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['PUT', 'OPTIONS'])) {
    return;
  }
  if (!(await requireAdmin(req, res))) {
    return;
  }

  try {
    const { budgetMin, budgetMax, currency } = updateSettingsSchema.parse(getRequestBody(req));
    const supabase = getSupabaseAdmin();

    const { data, error } = await supabase
      .from('settings')
      .upsert(
        {
          id: 1,
          budget_min: budgetMin,
          budget_max: budgetMax,
          currency,
        },
        { onConflict: 'id' },
      )
      .select('budget_min, budget_max, currency, drawn_at')
      .single();

    if (error || !data) {
      throw new Error(`Error al actualizar ajustes: ${error?.message ?? 'sin datos'}`);
    }

    res.status(200).json({
      ok: true,
      settings: {
        budgetMin: data.budget_min,
        budgetMax: data.budget_max,
        currency: data.currency,
        drawnAt: data.drawn_at,
      },
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
