import type { VercelRequest, VercelResponse } from '@vercel/node';
import { tokenSchema } from '../lib/validation.js';
import { enforceSameOriginCors, handleApiError } from './_lib/http.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'OPTIONS'])) {
    return;
  }

  try {
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const parsed = tokenSchema.safeParse(rawToken);
    if (!parsed.success) {
      res.status(400).json({ error: 'Enlace personal inválido.' });
      return;
    }

    const token = parsed.data;
    const supabase = getSupabaseAdmin();

    const [participantRes, settingsRes] = await Promise.all([
      supabase.from('participants').select('id, name, wish').eq('token', token).maybeSingle(),
      supabase
        .from('settings')
        .select('budget_min, budget_max, currency, drawn_at')
        .eq('id', 1)
        .maybeSingle(),
    ]);

    if (participantRes.error) {
      throw new Error('Error al consultar participante.');
    }
    if (settingsRes.error) {
      throw new Error('Error al consultar ajustes.');
    }

    const participant = participantRes.data;
    if (!participant) {
      res.status(404).json({
        error: 'No encontramos tu enlace personal. Verifica que lo hayas copiado completo.',
      });
      return;
    }

    const settings = settingsRes.data ?? {
      budget_min: 10000,
      budget_max: 15000,
      currency: 'CRC',
      drawn_at: null,
    };

    let recipient: { name: string; wish: string | null } | null = null;

    if (settings.drawn_at) {
      const { data: assignment, error: assignError } = await supabase
        .from('assignments')
        .select('receiver_id')
        .eq('giver_id', participant.id)
        .maybeSingle();

      if (assignError) {
        throw new Error('Error al consultar asignación.');
      }

      if (assignment?.receiver_id) {
        const { data: receiver, error: recError } = await supabase
          .from('participants')
          .select('name, wish')
          .eq('id', assignment.receiver_id)
          .maybeSingle();

        if (recError) {
          throw new Error('Error al consultar amigo secreto.');
        }

        if (receiver) {
          const trimmedWish = (receiver.wish ?? '').trim();
          recipient = {
            name: receiver.name,
            wish: trimmedWish.length > 0 ? trimmedWish : null,
          };
        }
      }
    }

    res.status(200).json({
      name: participant.name,
      wish: participant.wish ?? '',
      budgetMin: settings.budget_min,
      budgetMax: settings.budget_max,
      currency: settings.currency,
      drawn: Boolean(settings.drawn_at && recipient),
      drawnAt: settings.drawn_at,
      recipient,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
