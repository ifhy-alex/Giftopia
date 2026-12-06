import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClaimService, createSupabaseClaimStore } from '../lib/claim-service.js';
import { getEventMetadata } from '../lib/wish-storage.js';
import { getParticipantSessionToken } from './_lib/auth.js';
import { enforceSameOriginCors, handleApiError } from './_lib/http.js';
import { getSupabaseAdmin } from './_lib/supabase.js';

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (!enforceSameOriginCors(req, res, ['GET', 'OPTIONS'])) {
    return;
  }

  try {
    const supabase = getSupabaseAdmin();

    const [participantsRes, relationshipsRes, couplesRes, claimsRes, settingsRes, eventMeta] =
      await Promise.all([
        supabase
          .from('participants')
          .select('id, name, created_at')
          .order('created_at', { ascending: true }),
        supabase
          .from('relationships')
          .select('parent_id, child_id, kind, sort_order')
          .order('sort_order', { ascending: true }),
        supabase.from('couples').select('a_id, b_id'),
        supabase.from('claims').select('participant_id'),
        supabase
          .from('settings')
          .select('budget_min, budget_max, currency, drawn_at')
          .eq('id', 1)
          .maybeSingle(),
        getEventMetadata(supabase).catch(() => ({
          eventDate: '2026-12-24',
          eventLabel: 'Intercambio de Navidad',
        })),
      ]);

    if (participantsRes.error) {
      throw new Error(`Error al leer participantes: ${participantsRes.error.message}`);
    }
    if (relationshipsRes.error) {
      throw new Error(`Error al leer relaciones: ${relationshipsRes.error.message}`);
    }
    if (couplesRes.error) {
      throw new Error(`Error al leer parejas: ${couplesRes.error.message}`);
    }
    if (claimsRes.error) {
      throw new Error(`Error al leer reclamos: ${claimsRes.error.message}`);
    }
    if (settingsRes.error) {
      throw new Error(`Error al leer ajustes: ${settingsRes.error.message}`);
    }

    const claimedSet = new Set((claimsRes.data ?? []).map((c) => c.participant_id));

    let sessionParticipantId: string | null = null;
    const rawToken = getParticipantSessionToken(req);
    if (rawToken) {
      try {
        const service = createClaimService(createSupabaseClaimStore(supabase));
        const me = await service.getMe(rawToken);
        sessionParticipantId = me.id;
      } catch {
        sessionParticipantId = null;
      }
    }

    const settings = settingsRes.data ?? {
      budget_min: 10000,
      budget_max: 15000,
      currency: 'CRC',
      drawn_at: null,
    };

    res.status(200).json({
      participants: (participantsRes.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        claimed: claimedSet.has(p.id),
      })),
      relationships: (relationshipsRes.data ?? []).map((r) => ({
        parentId: r.parent_id,
        childId: r.child_id,
        kind: r.kind as 'parent' | 'step',
        sortOrder: r.sort_order ?? 0,
      })),
      couples: (couplesRes.data ?? []).map((c) => ({
        aId: c.a_id,
        bId: c.b_id,
      })),
      settings: {
        budgetMin: settings.budget_min,
        budgetMax: settings.budget_max,
        currency: settings.currency,
        drawn: Boolean(settings.drawn_at),
        eventDate: eventMeta.eventDate,
        eventLabel: eventMeta.eventLabel,
      },
      sessionParticipantId,
    });
  } catch (err) {
    handleApiError(res, err);
  }
}
