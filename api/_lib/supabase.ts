import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error('Configuración de base de datos incompleta en el servidor.');
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}

export async function invalidateDrawIfActive(supabase: SupabaseClient): Promise<boolean> {
  const { data: settings, error: fetchError } = await supabase
    .from('settings')
    .select('drawn_at')
    .eq('id', 1)
    .maybeSingle();

  if (fetchError) {
    throw new Error('No se pudo verificar el estado del sorteo.');
  }

  if (!settings?.drawn_at) {
    return false;
  }

  const { error: rpcError } = await supabase.rpc('invalidate_draw');
  if (rpcError) {
    // Fallback por si la función RPC aún no existiera
    const { error: delError } = await supabase
      .from('assignments')
      .delete()
      .neq('giver_id', '00000000-0000-0000-0000-000000000000');
    if (delError) {
      throw new Error('No se pudieron limpiar las asignaciones anteriores.');
    }
    const { error: updError } = await supabase
      .from('settings')
      .update({ drawn_at: null })
      .eq('id', 1);
    if (updError) {
      throw new Error('No se pudo reiniciar el estado del sorteo.');
    }
  }

  return true;
}
