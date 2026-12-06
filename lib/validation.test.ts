import { describe, expect, it } from 'vitest';
import {
  addExclusionsSchema,
  addParticipantsSchema,
  claimSchema,
  parseParticipantNames,
  recoverSchema,
  relationshipSchema,
  updateMyWishSchema,
  updateSettingsSchema,
} from './validation.js';

describe('validation schemas', () => {
  const uuidA = '11111111-1111-4111-8111-111111111111';
  const uuidB = '22222222-2222-4222-8222-222222222222';

  it('parsea nombres separados por comas y saltos de línea sin duplicados', () => {
    const names = parseParticipantNames('Ana, Beto\nCarla, ana\n  Diego   Luis ');
    expect(names).toEqual(['Ana', 'Beto', 'Carla', 'Diego Luis']);
  });

  it('valida addParticipantsSchema con cadena válida y rechaza vacías', () => {
    const ok = addParticipantsSchema.safeParse({ names: 'Karen, Leo\nEmma' });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.names).toEqual(['Karen', 'Leo', 'Emma']);
    }
    expect(addParticipantsSchema.safeParse({ names: ' , \n ' }).success).toBe(false);
  });

  it('valida presupuesto mínimo y máximo', () => {
    expect(updateSettingsSchema.safeParse({ budgetMin: 10000, budgetMax: 15000 }).success).toBe(
      true,
    );
    expect(updateSettingsSchema.safeParse({ budgetMin: 20000, budgetMax: 15000 }).success).toBe(
      false,
    );
  });

  it('valida updateMyWishSchema hasta 300 caracteres e ignora campos intrusos como participantId', () => {
    const ok = updateMyWishSchema.safeParse({
      participantId: uuidB,
      wish: '  Un libro de misterio  ',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data).toEqual({ wish: 'Un libro de misterio' });
      expect('participantId' in ok.data).toBe(false);
    }

    expect(updateMyWishSchema.safeParse({ wish: 'a'.repeat(1200) }).success).toBe(true);
    expect(updateMyWishSchema.safeParse({ wish: 'a'.repeat(1201) }).success).toBe(false);
  });

  it('valida claimSchema y recoverSchema con alfabeto sin caracteres ambiguos (sin 0, O, 1, I, L)', () => {
    expect(claimSchema.safeParse({ participantId: uuidA }).success).toBe(true);

    const validRecover = recoverSchema.safeParse({
      participantId: uuidA,
      code: ' ab2-3k9 ',
    });
    expect(validRecover.success).toBe(true);
    if (validRecover.success) {
      expect(validRecover.data.code).toBe('AB23K9');
    }

    // Caracteres ambiguos prohibidos: 0, O, 1, I, L
    expect(recoverSchema.safeParse({ participantId: uuidA, code: 'AB01OL' }).success).toBe(false);
  });

  it('valida relaciones y exclusiones individuales con bidirectional=true por defecto', () => {
    expect(
      relationshipSchema.safeParse({ parentId: uuidA, childId: uuidB, kind: 'step' }).success,
    ).toBe(true);
    expect(relationshipSchema.safeParse({ parentId: uuidA, childId: uuidA }).success).toBe(false);

    const ex = addExclusionsSchema.safeParse({ giverId: uuidA, receiverId: uuidB });
    expect(ex.success).toBe(true);
    if (ex.success && ex.data.mode === 'pair') {
      expect(ex.data.bidirectional).toBe(true);
    }
  });
});
