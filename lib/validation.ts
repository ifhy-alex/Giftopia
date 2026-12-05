import { z } from 'zod';

export const MAX_WISH_LENGTH = 300;
export const MAX_NAME_LENGTH = 80;

export const loginSchema = z.object({
  password: z.string().min(1, 'Ingresa la contraseña de administrador.'),
});

export function parseParticipantNames(raw: string | string[]): string[] {
  const parts = Array.isArray(raw) ? raw : raw.split(/[\n,]+/);
  const seen = new Set<string>();
  const cleaned: string[] = [];

  for (const item of parts) {
    const name = item.trim().replace(/\s+/g, ' ');
    if (!name) continue;
    const key = name.toLocaleLowerCase('es');
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(name);
    }
  }

  return cleaned;
}

export const addParticipantsSchema = z
  .object({
    names: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]),
  })
  .transform((data) => ({
    names: parseParticipantNames(data.names),
  }))
  .refine((data) => data.names.length > 0, {
    message: 'Debes indicar al menos un nombre válido.',
  })
  .refine((data) => data.names.every((n) => n.length <= MAX_NAME_LENGTH), {
    message: `Cada nombre debe tener como máximo ${MAX_NAME_LENGTH} caracteres.`,
  });

export const deleteParticipantSchema = z.object({
  id: z.string().uuid('ID de participante inválido.'),
});

const pairExclusionSchema = z
  .object({
    mode: z.literal('pair').default('pair'),
    giverId: z.string().uuid('ID de quien regala inválido.'),
    receiverId: z.string().uuid('ID de quien recibe inválido.'),
    bidirectional: z.boolean().default(true),
  })
  .refine((data) => data.giverId !== data.receiverId, {
    message: 'Una persona no puede excluirse a sí misma (ya está prohibido por defecto).',
  });

const groupExclusionSchema = z
  .object({
    mode: z.literal('group'),
    participantIds: z.array(z.string().uuid()).optional(),
    names: z.union([z.string(), z.array(z.string())]).optional(),
  })
  .refine(
    (data) =>
      (data.participantIds && new Set(data.participantIds).size >= 2) ||
      (data.names !== undefined && parseParticipantNames(data.names).length >= 2),
    {
      message: 'Un grupo de exclusión debe contener al menos 2 participantes distintos.',
    },
  );

export const addExclusionsSchema = z.union([groupExclusionSchema, pairExclusionSchema]);

export const deleteExclusionSchema = z.object({
  giverId: z.string().uuid('ID de quien regala inválido.'),
  receiverId: z.string().uuid('ID de quien recibe inválido.'),
  bidirectional: z.boolean().optional().default(false),
});

export const updateSettingsSchema = z
  .object({
    budgetMin: z.coerce
      .number()
      .int('El presupuesto mínimo debe ser un número entero.')
      .min(0, 'El presupuesto mínimo no puede ser negativo.')
      .max(100_000_000, 'El presupuesto mínimo es demasiado alto.'),
    budgetMax: z.coerce
      .number()
      .int('El presupuesto máximo debe ser un número entero.')
      .min(0, 'El presupuesto máximo no puede ser negativo.')
      .max(100_000_000, 'El presupuesto máximo es demasiado alto.'),
    currency: z.string().trim().min(1).max(10).optional().default('CRC'),
  })
  .refine((data) => data.budgetMax >= data.budgetMin, {
    message: 'El presupuesto máximo debe ser mayor o igual al mínimo.',
    path: ['budgetMax'],
  });

export const tokenSchema = z
  .string()
  .trim()
  .min(16, 'Enlace inválido.')
  .max(64, 'Enlace inválido.')
  .regex(/^[A-Za-z0-9_-]+$/, 'Enlace inválido.');

export const updateWishSchema = z.object({
  token: tokenSchema,
  wish: z
    .string()
    .max(MAX_WISH_LENGTH, `El regalo deseado no puede superar los ${MAX_WISH_LENGTH} caracteres.`)
    .transform((v) => v.trim()),
});
