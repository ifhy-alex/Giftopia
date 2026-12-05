export const SEED_PARTICIPANTS: readonly string[] = [
  'Alexander',
  'Kattia',
  'Álvaro',
  'Elida',
  'Karen',
  'Leo',
  'Emma',
  'Santiago',
  'Natalie',
  'Rodrigo',
  'Matías',
  'Mauricio',
  'Sebastián',
  'Ericka',
  'Daniel',
  'Mariangel',
  'Andrea',
] as const;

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

/**
 * Expande los pares y grupos del seed a todas las exclusiones dirigidas (a, b) y (b, a).
 */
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
