import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import {
  SEED_BUDGET,
  SEED_COUPLES,
  SEED_PARTICIPANTS,
  SEED_RELATIONSHIPS,
  buildSeedExclusions,
} from '../lib/seed-data.js';
import { ensurePrivateBucket, getEventMetadata, saveEventMetadata } from '../lib/wish-storage.js';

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

  console.log('Iniciando seed idempotente de Christmas Mystery...');

  // 1. Insertar participantes faltantes sin sobrescribir deseos ni reclamos existentes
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

  // 3. Sincronizar parejas (couples)
  const coupleRows = SEED_COUPLES.map(({ aName, bName }) => {
    const aId = idByName.get(aName);
    const bId = idByName.get(bName);
    if (!aId || !bId) {
      throw new Error(`No se encontró ID para la pareja ${aName} - ${bName}`);
    }
    return { a_id: aId, b_id: bId };
  });

  const { error: couplesError } = await supabase
    .from('couples')
    .upsert(coupleRows, { onConflict: 'a_id,b_id', ignoreDuplicates: true });

  if (couplesError) {
    throw new Error(`Error al insertar parejas: ${couplesError.message}`);
  }
  console.log(`Parejas sincronizadas: ${coupleRows.length}.`);

  // 4. Limpiar conexiones simbólicas ('step') antiguas y sincronizar relaciones directas
  await supabase.from('relationships').delete().eq('kind', 'step');

  const relationshipRows = SEED_RELATIONSHIPS.map(({ parentName, childName, kind, sortOrder }) => {
    const parentId = idByName.get(parentName);
    const childId = idByName.get(childName);
    if (!parentId || !childId) {
      throw new Error(`No se encontró ID para la relación ${parentName} -> ${childName}`);
    }
    return {
      parent_id: parentId,
      child_id: childId,
      kind,
      sort_order: sortOrder,
    };
  });

  const { error: relError } = await supabase
    .from('relationships')
    .upsert(relationshipRows, { onConflict: 'parent_id,child_id' });

  if (relError) {
    throw new Error(`Error al sincronizar relaciones: ${relError.message}`);
  }
  console.log(`Relaciones del árbol sincronizadas: ${relationshipRows.length}.`);

  // 5. Expandir e insertar exclusiones de forma idempotente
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

  // 6. Configurar presupuesto (₡10 000 a ₡15 000 CRC) preservando drawn_at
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

  // 7. Asegurar bucket privado para fotos de regalos y fecha del intercambio (24 dic)
  await ensurePrivateBucket(supabase);
  const currentEvent = await getEventMetadata(supabase);
  await saveEventMetadata(supabase, currentEvent);
  console.log(`Bucket privado y fecha del intercambio (${currentEvent.eventDate}) listos.`);
  console.log('Seed de Christmas Mystery completado con éxito.');
}

main().catch((err: unknown) => {
  console.error('Fallo al ejecutar el seed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
