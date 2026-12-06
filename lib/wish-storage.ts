import crypto from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export const PRIVATE_BUCKET = 'christmas-mystery';
export const MAX_IMAGES_PER_WISH = 3;
export const MAX_IMAGE_BYTES = 650 * 1024; // 650 KB ya comprimida

const ALLOWED_MIMES: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

let bucketEnsured = false;

export async function ensurePrivateBucket(supabase: SupabaseClient): Promise<void> {
  if (bucketEnsured) return;

  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) {
    throw new Error(`No se pudo consultar Storage: ${listErr.message}`);
  }

  const bucketAllowedMimes = [...Object.keys(ALLOWED_MIMES), 'application/json'];
  const exists = (buckets ?? []).some((b) => b.name === PRIVATE_BUCKET);

  if (!exists) {
    const { error: createErr } = await supabase.storage.createBucket(PRIVATE_BUCKET, {
      public: false,
      fileSizeLimit: MAX_IMAGE_BYTES,
      allowedMimeTypes: bucketAllowedMimes,
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`No se pudo crear el bucket privado: ${createErr.message}`);
    }
  } else {
    await supabase.storage.updateBucket(PRIVATE_BUCKET, {
      public: false,
      fileSizeLimit: MAX_IMAGE_BYTES,
      allowedMimeTypes: bucketAllowedMimes,
    });
  }

  bucketEnsured = true;
}

export interface DecodedDataUrl {
  mime: string;
  ext: string;
  buffer: Buffer;
}

export function parseImageDataUrl(dataUrl: string): DecodedDataUrl {
  const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Formato de imagen no soportado. Usa JPG, PNG o WebP.');
  }

  const mime = match[1]!;
  const ext = ALLOWED_MIMES[mime];
  if (!ext) {
    throw new Error('Tipo de imagen no permitido.');
  }

  const buffer = Buffer.from(match[2]!, 'base64');
  if (buffer.byteLength < 32) {
    throw new Error('El archivo de imagen está vacío o dañado.');
  }
  if (buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('La imagen supera el tamaño máximo permitido (650 KB).');
  }

  // Verificación básica de magic bytes
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isPng && !isJpeg && !isWebp) {
    throw new Error('El archivo no es una imagen válida.');
  }

  return { mime, ext, buffer };
}

const SAFE_IMAGE_NAME = /^[a-f0-9-]{16,40}\.(?:webp|jpg|png)$/;

export function isValidImageFileName(name: string): boolean {
  return SAFE_IMAGE_NAME.test(name);
}

export async function listParticipantImages(
  supabase: SupabaseClient,
  participantId: string,
): Promise<string[]> {
  await ensurePrivateBucket(supabase);
  const { data, error } = await supabase.storage
    .from(PRIVATE_BUCKET)
    .list(`wishes/${participantId}`, {
      limit: 20,
      sortBy: { column: 'created_at', order: 'asc' },
    });

  if (error || !data) return [];

  return data
    .map((f) => f.name)
    .filter((name) => isValidImageFileName(name))
    .slice(0, MAX_IMAGES_PER_WISH);
}

export async function listParticipantIdsWithImages(
  supabase: SupabaseClient,
  participantIds: readonly string[],
): Promise<Set<string>> {
  await ensurePrivateBucket(supabase);
  const result = new Set<string>();

  await Promise.all(
    participantIds.map(async (pid) => {
      const files = await listParticipantImages(supabase, pid);
      if (files.length > 0) {
        result.add(pid);
      }
    }),
  );

  return result;
}

export async function uploadParticipantImage(
  supabase: SupabaseClient,
  participantId: string,
  dataUrl: string,
): Promise<string> {
  await ensurePrivateBucket(supabase);

  const existing = await listParticipantImages(supabase, participantId);
  if (existing.length >= MAX_IMAGES_PER_WISH) {
    throw new Error(`Solo puedes subir hasta ${MAX_IMAGES_PER_WISH} imágenes. Borra una primero.`);
  }

  const { mime, ext, buffer } = parseImageDataUrl(dataUrl);
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const path = `wishes/${participantId}/${fileName}`;

  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload(path, buffer, {
    contentType: mime,
    upsert: false,
  });

  if (error) {
    throw new Error(`No se pudo guardar la imagen: ${error.message}`);
  }

  return fileName;
}

export async function deleteParticipantImage(
  supabase: SupabaseClient,
  participantId: string,
  fileName: string,
): Promise<void> {
  if (!isValidImageFileName(fileName)) {
    throw new Error('Nombre de imagen inválido.');
  }
  await ensurePrivateBucket(supabase);
  const path = `wishes/${participantId}/${fileName}`;
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).remove([path]);
  if (error) {
    throw new Error(`No se pudo eliminar la imagen: ${error.message}`);
  }
}

export async function downloadParticipantImage(
  supabase: SupabaseClient,
  participantId: string,
  fileName: string,
): Promise<{ buffer: Buffer; contentType: string } | null> {
  if (!isValidImageFileName(fileName)) {
    return null;
  }
  await ensurePrivateBucket(supabase);
  const path = `wishes/${participantId}/${fileName}`;
  const { data, error } = await supabase.storage.from(PRIVATE_BUCKET).download(path);
  if (error || !data) {
    return null;
  }

  const arrayBuf = await data.arrayBuffer();
  const ext = fileName.split('.').pop()?.toLowerCase();
  const contentType =
    ext === 'webp' ? 'image/webp' : ext === 'png' ? 'image/png' : 'image/jpeg';

  return {
    buffer: Buffer.from(arrayBuf),
    contentType,
  };
}

/**
 * Texto extendido (>300 chars) y metadatos del evento guardados en el bucket privado
 * como respaldo transparente por si la restricción SQL antigua aún fuera de 300 caracteres.
 */
export async function saveExtendedWishText(
  supabase: SupabaseClient,
  participantId: string,
  wish: string,
): Promise<void> {
  await ensurePrivateBucket(supabase);
  const path = `meta/wish-${participantId}.json`;
  if (wish.length <= 300) {
    await supabase.storage.from(PRIVATE_BUCKET).remove([path]);
    return;
  }
  const payload = Buffer.from(JSON.stringify({ wish }), 'utf8');
  await supabase.storage.from(PRIVATE_BUCKET).upload(path, payload, {
    contentType: 'application/json',
    upsert: true,
  });
}

export async function loadExtendedWishText(
  supabase: SupabaseClient,
  participantId: string,
  dbWish: string,
): Promise<string> {
  if (dbWish.length < 295) {
    return dbWish;
  }
  await ensurePrivateBucket(supabase);
  const { data, error } = await supabase.storage
    .from(PRIVATE_BUCKET)
    .download(`meta/wish-${participantId}.json`);
  if (error || !data) return dbWish;
  try {
    const parsed = JSON.parse(await data.text()) as { wish?: string };
    return typeof parsed.wish === 'string' ? parsed.wish : dbWish;
  } catch {
    return dbWish;
  }
}

export interface EventMetadata {
  eventDate: string; // YYYY-MM-DD
  eventLabel: string;
}

function getAesKey(): Buffer {
  const secret = process.env.JWT_SECRET ?? 'fallback-dev-secret-at-least-32-chars';
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

export function encryptRecoveryCode(code: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(code, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptRecoveryCode(payload: string): string | null {
  try {
    const parts = payload.split('.');
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0]!, 'base64url');
    const tag = Buffer.from(parts[1]!, 'base64url');
    const data = Buffer.from(parts[2]!, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

export interface ParticipantPrivateState {
  encryptedCode?: string;
  envelopeOpenedAt?: string | null;
}

export async function getParticipantPrivateState(
  supabase: SupabaseClient,
  participantId: string,
): Promise<ParticipantPrivateState> {
  await ensurePrivateBucket(supabase);
  const { data, error } = await supabase.storage
    .from(PRIVATE_BUCKET)
    .download(`meta/pstate-${participantId}.json`);
  if (error || !data) return {};
  try {
    return JSON.parse(await data.text()) as ParticipantPrivateState;
  } catch {
    return {};
  }
}

export async function updateParticipantPrivateState(
  supabase: SupabaseClient,
  participantId: string,
  patch: Partial<ParticipantPrivateState>,
): Promise<ParticipantPrivateState> {
  await ensurePrivateBucket(supabase);
  const current = await getParticipantPrivateState(supabase, participantId);
  const next: ParticipantPrivateState = { ...current, ...patch };
  const buf = Buffer.from(JSON.stringify(next), 'utf8');
  await supabase.storage.from(PRIVATE_BUCKET).upload(`meta/pstate-${participantId}.json`, buf, {
    contentType: 'application/json',
    upsert: true,
  });
  return next;
}

export async function clearParticipantPrivateState(
  supabase: SupabaseClient,
  participantId: string,
): Promise<void> {
  await ensurePrivateBucket(supabase);
  await supabase.storage.from(PRIVATE_BUCKET).remove([`meta/pstate-${participantId}.json`]);
}

const DEFAULT_EVENT: EventMetadata = {
  eventDate: '2026-12-24',
  eventLabel: 'Intercambio de Navidad',
};

export async function getEventMetadata(supabase: SupabaseClient): Promise<EventMetadata> {
  await ensurePrivateBucket(supabase);
  const { data, error } = await supabase.storage
    .from(PRIVATE_BUCKET)
    .download('meta/event.json');
  if (error || !data) {
    return { ...DEFAULT_EVENT };
  }
  try {
    const parsed = JSON.parse(await data.text()) as Partial<EventMetadata>;
    return {
      eventDate:
        typeof parsed.eventDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.eventDate)
          ? parsed.eventDate
          : DEFAULT_EVENT.eventDate,
      eventLabel:
        typeof parsed.eventLabel === 'string' && parsed.eventLabel.trim()
          ? parsed.eventLabel.trim()
          : DEFAULT_EVENT.eventLabel,
    };
  } catch {
    return { ...DEFAULT_EVENT };
  }
}

export async function saveEventMetadata(
  supabase: SupabaseClient,
  meta: EventMetadata,
): Promise<EventMetadata> {
  await ensurePrivateBucket(supabase);
  const clean: EventMetadata = {
    eventDate: meta.eventDate,
    eventLabel: meta.eventLabel.trim() || DEFAULT_EVENT.eventLabel,
  };
  const payload = Buffer.from(JSON.stringify(clean), 'utf8');
  const { error } = await supabase.storage.from(PRIVATE_BUCKET).upload('meta/event.json', payload, {
    contentType: 'application/json',
    upsert: true,
  });
  if (error) {
    throw new Error(`No se pudo guardar la fecha del intercambio: ${error.message}`);
  }
  return clean;
}
