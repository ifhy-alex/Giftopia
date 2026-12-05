import type { VercelRequest, VercelResponse } from '@vercel/node';
import { enforceSameOriginCors, handleApiError, requireAdmin } from '../_lib/http.ts';
import { getSupabaseAdmin } from '../_lib/supabase.ts';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'OPTIONS'])) {
    return;
  }
  if (!(await requireAdmin(req, res))) {
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    const [participantsRes, exclusionsRes, settingsRes] = await Promise.all([
      supabase
        .from('participants')
        .select('id, name, token, created_at')
        .order('name', { ascending: true }),
      supabase.from('exclusions').select('giver_id, receiver_id'),
      supabase
        .from('settings')
        .select('budget_min, budget_max, currency, drawn_at')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    if (participantsRes.error) {
      throw new Error(`Error al leer participantes: ${participantsRes.error.message}`);
    }
    if (exclusionsRes.error) {
      throw new Error(`Error al leer exclusiones: ${exclusionsRes.error.message}`);
    }
    if (settingsRes.error) {
      throw new Error(`Error al leer ajustes: ${settingsRes.error.message}`);
    }

    const settingsRow = settingsRes.data ?? {
      budget_min: 10000,
      budget_max: 15000,
      currency: 'CRC',
      drawn_at: null,
    };

    // IMPORTANTE: Nunca devolver asignaciones ni los regalos deseados al administrador.
    res.status(200).json({
      participants: (participantsRes.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        link: `/p/${p.token}`,
        createdAt: p.created_at,
      })),
      exclusions: (exclusionsRes.data ?? []).map((e) => ({
        giverId: e.giver_id,
        receiverId: e.receiver_id,
      })),
      settings: {
        budgetMin: settingsRow.budget_min,
        budgetMax: settingsRow.budget_max,
        currency: settingsRow.currency,
        drawnAt: settingsRow.drawn_at,
      },
      hasDraw: Boolean(settingsRow.drawn_at),
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
