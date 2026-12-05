import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ImpossibleDrawError, runSecretSantaDraw } from '../../lib/draw.js';
import { enforceSameOriginCors, handleApiError, requireAdmin } from '../_lib/http.js';
import { getSupabaseAdmin } from '../_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['POST', 'OPTIONS'])) {
    return;
  }
  if (!(await requireAdmin(req, res))) {
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    const [participantsRes, exclusionsRes] = await Promise.all([
      supabase.from('participants').select('id'),
      supabase.from('exclusions').select('giver_id, receiver_id'),
    ]);

    if (participantsRes.error) {
      throw new Error(`Error al leer participantes: ${participantsRes.error.message}`);
    }
    if (exclusionsRes.error) {
      throw new Error(`Error al leer exclusiones: ${exclusionsRes.error.message}`);
    }

    const participantIds = (participantsRes.data ?? []).map((p) => p.id);
    const exclusions = (exclusionsRes.data ?? []).map((e) => ({
      giverId: e.giver_id,
      receiverId: e.receiver_id,
    }));

    const assignments = runSecretSantaDraw(participantIds, exclusions);
    const pairsPayload = assignments.map((a) => ({
      giver_id: a.giverId,
      receiver_id: a.receiverId,
    }));

    // Guardar atómicamente mediante RPC transaccional
    let drawnAt: string;
    const { data: rpcData, error: rpcError } = await supabase.rpc('save_draw_assignments', {
      p_pairs: pairsPayload,
    });

    if (rpcError) {
      // Fallback en caso de que el RPC no exista
      const { error: delError } = await supabase
        .from('assignments')
        .delete()
        .neq('giver_id', '00000000-0000-0000-0000-000000000000');
      if (delError) {
        throw new Error(`Error al limpiar sorteo anterior: ${delError.message}`);
      }

      const { error: insError } = await supabase.from('assignments').insert(pairsPayload);
      if (insError) {
        throw new Error(`Error al guardar asignaciones: ${insError.message}`);
      }

      drawnAt = new Date().toISOString();
      const { error: updError } = await supabase
        .from('settings')
        .update({ drawn_at: drawnAt })
        .eq('id', 1);
      if (updError) {
        throw new Error(`Error al actualizar fecha del sorteo: ${updError.message}`);
      }
    } else {
      drawnAt = typeof rpcData === 'string' ? rpcData : new Date().toISOString();
    }

    // IMPORTANTE: Nunca devolver las asignaciones al administrador.
    res.status(200).json({
      ok: true,
      drawnAt,
      participantCount: assignments.length,
    });
  } catch (err) {
    if (err instanceof ImpossibleDrawError) {
      res.status(422).json({ error: err.message });
      return;
    }
    handleApiError(res, err);
  }
}
