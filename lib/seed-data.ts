export const SEED_PARTICIPANTS: readonly string[] = [
  'Elida',
  'Álvaro',
  'Kattia',
  'Alexander',
  'Ericka',
  'Daniel',
  'Mariangel',
  'Karen',
  'Leo',
  'Emma',
  'Santiago',
  'Andrea',
  'Natalie',
  'Rodrigo',
  'Mauricio',
  'Matías',
  'Sebastián',
] as const;

export type RelationshipKind = 'parent' | 'step';

export interface NamedRelationship {
  parentName: string;
  childName: string;
  kind: RelationshipKind;
  sortOrder: number;
}

export interface NamedCouple {
  aName: string;
  bName: string;
}

/**
 * Parejas familiares:
 * - Elida y Álvaro
 * - Karen y Leo
 * - Natalie y Rodrigo
 */
export const SEED_COUPLES: readonly NamedCouple[] = [
  { aName: 'Elida', bName: 'Álvaro' },
  { aName: 'Karen', bName: 'Leo' },
  { aName: 'Natalie', bName: 'Rodrigo' },
];

/**
 * Relaciones directas padres/hijos (sin líneas simbólicas):
 * - Elida es mamá de Kattia, Ericka, Karen, Andrea y Natalie (de mayor a menor).
 * - Alexander es hijo de Kattia.
 * - Ericka es mamá de Daniel y Mariangel.
 * - Karen y Leo son papás de Emma y Santiago.
 * - Natalie y Rodrigo son papás de Mauricio, Matías y Sebastián.
 * - Andrea no tiene hijos.
 */
export const SEED_RELATIONSHIPS: readonly NamedRelationship[] = [
  // Hijas de Elida (de mayor a menor)
  { parentName: 'Elida', childName: 'Kattia', kind: 'parent', sortOrder: 1 },
  { parentName: 'Elida', childName: 'Ericka', kind: 'parent', sortOrder: 2 },
  { parentName: 'Elida', childName: 'Karen', kind: 'parent', sortOrder: 3 },
  { parentName: 'Elida', childName: 'Andrea', kind: 'parent', sortOrder: 4 },
  { parentName: 'Elida', childName: 'Natalie', kind: 'parent', sortOrder: 5 },

  // Familia Kattia
  { parentName: 'Kattia', childName: 'Alexander', kind: 'parent', sortOrder: 1 },

  // Familia Ericka
  { parentName: 'Ericka', childName: 'Daniel', kind: 'parent', sortOrder: 1 },
  { parentName: 'Ericka', childName: 'Mariangel', kind: 'parent', sortOrder: 2 },

  // Familia Karen y Leo
  { parentName: 'Karen', childName: 'Emma', kind: 'parent', sortOrder: 1 },
  { parentName: 'Karen', childName: 'Santiago', kind: 'parent', sortOrder: 2 },
  { parentName: 'Leo', childName: 'Emma', kind: 'parent', sortOrder: 1 },
  { parentName: 'Leo', childName: 'Santiago', kind: 'parent', sortOrder: 2 },

  // Familia Natalie y Rodrigo
  { parentName: 'Natalie', childName: 'Mauricio', kind: 'parent', sortOrder: 1 },
  { parentName: 'Natalie', childName: 'Matías', kind: 'parent', sortOrder: 2 },
  { parentName: 'Natalie', childName: 'Sebastián', kind: 'parent', sortOrder: 3 },
  { parentName: 'Rodrigo', childName: 'Mauricio', kind: 'parent', sortOrder: 1 },
  { parentName: 'Rodrigo', childName: 'Matías', kind: 'parent', sortOrder: 2 },
  { parentName: 'Rodrigo', childName: 'Sebastián', kind: 'parent', sortOrder: 3 },
];

export const SEED_EXCLUSION_PAIRS: readonly [string, string][] = [
  ['Elida', 'Álvaro'],
  ['Alexander', 'Kattia'],
];

export const SEED_EXCLUSION_GROUPS: readonly (readonly string[])[] = [
  ['Karen', 'Leo', 'Santiago', 'Emma'],
  ['Natalie', 'Rodrigo', 'Sebastián', 'Mauricio', 'Matías'],
  ['Ericka', 'Daniel', 'Mariangel'],
];

export const SEED_BUDGET = {
  min: 10000,
  max: 15000,
  currency: 'CRC',
} as const;

export interface NamedExclusion {
  giverName: string;
  receiverName: string;
}

export function buildSeedExclusions(): NamedExclusion[] {
  const seen = new Set<string>();
  const result: NamedExclusion[] = [];

  const addPair = (a: string, b: string) => {
    if (a === b) return;
    const keyAB = `${a}=>${b}`;
    if (!seen.has(keyAB)) {
      seen.add(keyAB);
      result.push({ giverName: a, receiverName: b });
    }
    const keyBA = `${b}=>${a}`;
    if (!seen.has(keyBA)) {
      seen.add(keyBA);
      result.push({ giverName: b, receiverName: a });
    }
  };

  for (const [a, b] of SEED_EXCLUSION_PAIRS) {
    addPair(a, b);
  }

  for (const group of SEED_EXCLUSION_GROUPS) {
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        const a = group[i];
        const b = group[j];
        if (a && b) {
          addPair(a, b);
        }
      }
    }
  }

  return result;
}
