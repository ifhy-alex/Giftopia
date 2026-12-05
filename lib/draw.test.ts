import { describe, expect, it } from 'vitest';
import {
  ImpossibleDrawError,
  runSecretSantaDraw,
  validateDrawAssignments,
  type ExclusionRule,
} from './draw.js';
import { SEED_PARTICIPANTS, buildSeedExclusions } from './seed-data.js';

describe('runSecretSantaDraw', () => {
  it('genera 1000 sorteos válidos con los datos del seed (17 participantes y grupos de exclusión)', () => {
    const participants = [...SEED_PARTICIPANTS];
    const exclusions: ExclusionRule[] = buildSeedExclusions().map((e) => ({
      giverId: e.giverName,
      receiverId: e.receiverName,
    }));

    expect(participants).toHaveLength(17);
    expect(exclusions).toHaveLength(42);

    const uniqueOutcomes = new Set<string>();

    for (let i = 0; i < 1000; i += 1) {
      const result = runSecretSantaDraw(participants, exclusions);
      expect(result).toHaveLength(17);
      expect(validateDrawAssignments(participants, exclusions, result)).toBe(true);

      const signature = result
        .slice()
        .sort((a, b) => a.giverId.localeCompare(b.giverId))
        .map((a) => `${a.giverId}->${a.receiverId}`)
        .join('|');
      uniqueOutcomes.add(signature);
    }

    // Verifica que haya aleatoriedad real entre ejecuciones
    expect(uniqueOutcomes.size).toBeGreaterThan(500);
  });

  it('funciona correctamente con 3 personas sin exclusiones', () => {
    const participants = ['Ana', 'Beto', 'Carla'];
    const outcomes = new Set<string>();

    for (let i = 0; i < 50; i += 1) {
      const result = runSecretSantaDraw(participants, []);
      expect(validateDrawAssignments(participants, [], result)).toBe(true);
      const map = new Map(result.map((a) => [a.giverId, a.receiverId]));
      outcomes.add(`${map.get('Ana')}-${map.get('Beto')}-${map.get('Carla')}`);
    }

    // Con 3 personas existen exactamente 2 desarreglos posibles (ciclos de longitud 3)
    expect(outcomes.size).toBe(2);
    expect(outcomes.has('Beto-Carla-Ana')).toBe(true);
    expect(outcomes.has('Carla-Ana-Beto')).toBe(true);
  });

  it('funciona con 3 personas cuando hay una exclusión unidireccional (fuerza un único ciclo)', () => {
    const participants = ['Ana', 'Beto', 'Carla'];
    const exclusions: ExclusionRule[] = [{ giverId: 'Ana', receiverId: 'Beto' }];

    const result = runSecretSantaDraw(participants, exclusions);
    expect(validateDrawAssignments(participants, exclusions, result)).toBe(true);
    const map = new Map(result.map((a) => [a.giverId, a.receiverId]));
    expect(map.get('Ana')).toBe('Carla');
    expect(map.get('Carla')).toBe('Beto');
    expect(map.get('Beto')).toBe('Ana');
  });

  it('lanza ImpossibleDrawError con menos de 2 participantes', () => {
    expect(() => runSecretSantaDraw([], [])).toThrow(ImpossibleDrawError);
    expect(() => runSecretSantaDraw(['Solo'], [])).toThrow(ImpossibleDrawError);
  });

  it('lanza ImpossibleDrawError cuando 2 participantes se excluyen entre sí', () => {
    const participants = ['Ana', 'Beto'];
    const exclusions: ExclusionRule[] = [{ giverId: 'Ana', receiverId: 'Beto' }];

    expect(() => runSecretSantaDraw(participants, exclusions)).toThrow(ImpossibleDrawError);
    expect(() => runSecretSantaDraw(participants, exclusions)).toThrow(/exclusiones imposibles/i);
  });

  it('lanza ImpossibleDrawError en un caso sin solución por cuello de botella (teorema de Hall)', () => {
    // 4 participantes: A y B solo pueden regalarle a C (ambos excluyen a D y entre sí),
    // lo que hace imposible asignar receptores distintos a A y B.
    const participants = ['A', 'B', 'C', 'D'];
    const exclusions: ExclusionRule[] = [
      { giverId: 'A', receiverId: 'B' },
      { giverId: 'A', receiverId: 'D' },
      { giverId: 'B', receiverId: 'A' },
      { giverId: 'B', receiverId: 'D' },
    ];

    expect(() => runSecretSantaDraw(participants, exclusions)).toThrow(ImpossibleDrawError);
  });

  it('lanza ImpossibleDrawError cuando 3 personas tienen exclusión bidireccional entre dos de ellas', () => {
    // Con A <-> B excluidos en 3 personas: A debe regalar a C y B también debe regalar a C -> imposible.
    const participants = ['A', 'B', 'C'];
    const exclusions: ExclusionRule[] = [
      { giverId: 'A', receiverId: 'B' },
      { giverId: 'B', receiverId: 'A' },
    ];

    expect(() => runSecretSantaDraw(participants, exclusions)).toThrow(ImpossibleDrawError);
  });
});
