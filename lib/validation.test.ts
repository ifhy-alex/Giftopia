import { describe, expect, it } from 'vitest';
import {
  addExclusionsSchema,
  addParticipantsSchema,
  parseParticipantNames,
  updateSettingsSchema,
  updateWishSchema,
} from './validation.ts';

describe('validation schemas', () => {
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

    const bad = addParticipantsSchema.safeParse({ names: ' , \n ' });
    expect(bad.success).toBe(false);
  });

  it('valida presupuesto mínimo y máximo', () => {
    expect(updateSettingsSchema.safeParse({ budgetMin: 10000, budgetMax: 15000 }).success).toBe(
      true,
    );
    expect(updateSettingsSchema.safeParse({ budgetMin: 20000, budgetMax: 15000 }).success).toBe(
      false,
    );
  });

  it('valida deseo de máximo 300 caracteres', () => {
    const validToken = 'abcdefghijklmnopqrstuv';
    expect(updateWishSchema.safeParse({ token: validToken, wish: 'Un libro' }).success).toBe(true);
    expect(
      updateWishSchema.safeParse({ token: validToken, wish: 'a'.repeat(301) }).success,
    ).toBe(false);
  });

  it('valida exclusiones individuales con bidirectional por defecto en true', () => {
    const res = addExclusionsSchema.safeParse({
      giverId: '11111111-1111-4111-8111-111111111111',
      receiverId: '22222222-2222-4222-8222-222222222222',
    });
    expect(res.success).toBe(true);
    if (res.success && res.data.mode === 'pair') {
      expect(res.data.bidirectional).toBe(true);
    }
  });
});
