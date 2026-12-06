import { z } from 'zod';
import { RECOVERY_ALPHABET, RECOVERY_CODE_LENGTH, normalizeRecoveryCode } from './recovery-code.js';

export const MAX_WISH_LENGTH = 1200;
export const MAX_NAME_LENGTH = 80;

const RECOVERY_REGEX = new RegExp(`^[${RECOVERY_ALPHABET}]{${RECOVERY_CODE_LENGTH}}$`);

export const participantIdSchema = z.string().uuid('Identificador de participante inválido.');

export const claimSchema = z.object({
  participantId: participantIdSchema,
});

export const recoverSchema = z.object({
  participantId: participantIdSchema,
  code: z
    .string()
    .min(1, 'Ingresa tu código de recuperación.')
    .transform((v) => normalizeRecoveryCode(v))
    .refine((v) => RECOVERY_REGEX.test(v), {
      message: `El código debe tener ${RECOVERY_CODE_LENGTH} caracteres válidos (sin 0, O, 1, I ni L).`,
    }),
});

/**
 * PUT /me/wish: NUNCA acepta participantId ni token en el body;
 * la identidad proviene únicamente de la cookie httpOnly de sesión.
 */
export const updateMyWishSchema = z.object({
  wish: z
    .string()
    .max(MAX_WISH_LENGTH, `El regalo deseado no puede superar los ${MAX_WISH_LENGTH} caracteres.`)
    .transform((v) => v.trim()),
});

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
  id: participantIdSchema,
});

export const relationshipSchema = z
  .object({
    parentId: participantIdSchema,
    childId: participantIdSchema,
    kind: z.enum(['parent', 'step']).default('parent'),
    sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  })
  .refine((data) => data.parentId !== data.childId, {
    message: 'Una persona no puede ser padre o madre de sí misma.',
  });

export const deleteRelationshipSchema = z.object({
  parentId: participantIdSchema,
  childId: participantIdSchema,
});

export const coupleSchema = z
  .object({
    aId: participantIdSchema,
    bId: participantIdSchema,
  })
  .refine((data) => data.aId !== data.bId, {
    message: 'Una pareja debe estar formada por dos personas distintas.',
  });

const pairExclusionSchema = z
  .object({
    mode: z.literal('pair').default('pair'),
    giverId: participantIdSchema,
    receiverId: participantIdSchema,
    bidirectional: z.boolean().default(true),
  })
  .refine((data) => data.giverId !== data.receiverId, {
    message: 'Una persona no puede excluirse a sí misma (ya está prohibido por defecto).',
  });

const groupExclusionSchema = z
  .object({
    mode: z.literal('group'),
    participantIds: z.array(participantIdSchema).optional(),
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
  giverId: participantIdSchema,
  receiverId: participantIdSchema,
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
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida (usa formato AAAA-MM-DD).')
      .optional(),
    eventLabel: z.string().trim().max(80).optional(),
  })
  .refine((data) => data.budgetMax >= data.budgetMin, {
    message: 'El presupuesto máximo debe ser mayor o igual al mínimo.',
    path: ['budgetMax'],
  });

export const uploadWishImageSchema = z.object({
  dataUrl: z.string().min(50, 'Imagen inválida.').max(1_000_000, 'La imagen es demasiado pesada.'),
});

export const deleteWishImageSchema = z.object({
  fileName: z.string().min(5).max(80),
});
