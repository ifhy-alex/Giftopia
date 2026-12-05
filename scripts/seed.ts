import 'dotenv/config';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import {
  SEED_BUDGET,
  SEED_PARTICIPANTS,
  buildSeedExclusions,
} from '../lib/seed-data.ts';

function generateToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'Error: faltan las variables de entorno SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.',
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  console.log('Iniciando seed idempotente de Amigo Secreto...');

  // 1. Insertar participantes sin sobrescribir tokens ni deseos existentes
  const { data: existingParticipants, error: fetchError } = await supabase
    .from('participants')
    .select('id, name');

  if (fetchError) {
    throw new Error(`Error al consultar participantes: ${fetchError.message}`);
  }

  const existingNames = new Set((existingParticipants ?? []).map((p) => p.name));
  const missingParticipants = SEED_PARTICIPANTS.filter((name) => !existingNames.has(name));

  if (missingParticipants.length > 0) {
    const rows = missingParticipants.map((name) => ({
      name,
      token: generateToken(),
      wish: '',
    }));

    const { error: insertError } = await supabase.from('participants').insert(rows);
    if (insertError) {
      throw new Error(`Error al insertar participantes: ${insertError.message}`);
    }
    console.log(`Participantes creados: ${missingParticipants.length}`);
  } else {
    console.log('Todos los participantes precargados ya existían (sin cambios).');
  }

  // 2. Obtener mapa nombre -> id
  const { data: allParticipants, error: allError } = await supabase
    .from('participants')
    .select('id, name');

  if (allError || !allParticipants) {
    throw new Error(`Error al cargar participantes: ${allError?.message ?? 'sin datos'}`);
  }

  const idByName = new Map(allParticipants.map((p) => [p.name, p.id]));

  // 3. Expandir e insertar exclusiones de forma idempotente
  const namedExclusions = buildSeedExclusions();
  const exclusionRows = namedExclusions.map(({ giverName, receiverName }) => {
    const giverId = idByName.get(giverName);
    const receiverId = idByName.get(receiverName);
    if (!giverId || !receiverId) {
      throw new Error(`No se encontró ID para la exclusión ${giverName} -> ${receiverName}`);
    }
    return { giver_id: giverId, receiver_id: receiverId };
  });

  const { error: exclusionsError } = await supabase
    .from('exclusions')
    .upsert(exclusionRows, { onConflict: 'giver_id,receiver_id', ignoreDuplicates: true });

  if (exclusionsError) {
    throw new Error(`Error al insertar exclusiones: ${exclusionsError.message}`);
  }
  console.log(`Exclusiones sincronizadas: ${exclusionRows.length} pares dirigidos.`);

  // 4. Configurar presupuesto (₡10 000 a ₡15 000 CRC) preservando drawn_at si ya existe
  const { data: existingSettings, error: settingsFetchError } = await supabase
    .from('settings')
    .select('id, drawn_at')
    .eq('id', 1)
    .maybeSingle();

  if (settingsFetchError) {
    throw new Error(`Error al consultar ajustes: ${settingsFetchError.message}`);
  }

  if (!existingSettings) {
    const { error: settingsInsertError } = await supabase.from('settings').insert({
      id: 1,
      budget_min: SEED_BUDGET.min,
      budget_max: SEED_BUDGET.max,
      currency: SEED_BUDGET.currency,
      drawn_at: null,
    });
    if (settingsInsertError) {
      throw new Error(`Error al crear ajustes: ${settingsInsertError.message}`);
    }
  } else {
    const { error: settingsUpdateError } = await supabase
      .from('settings')
      .update({
        budget_min: SEED_BUDGET.min,
        budget_max: SEED_BUDGET.max,
        currency: SEED_BUDGET.currency,
      })
      .eq('id', 1);
    if (settingsUpdateError) {
      throw new Error(`Error al actualizar ajustes: ${settingsUpdateError.message}`);
    }
  }

  console.log(
    `Presupuesto configurado: ₡${SEED_BUDGET.min.toLocaleString('es-CR')} a ₡${SEED_BUDGET.max.toLocaleString('es-CR')} (${SEED_BUDGET.currency}).`,
  );
  console.log('Seed completado con éxito. (Por seguridad, ningún token fue impreso en consola.)');
}

main().catch((err: unknown) => {
  console.error('Fallo al ejecutar el seed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
