import { describe, expect, it } from 'vitest';
import {
  SEED_COUPLES,
  SEED_PARTICIPANTS,
  SEED_RELATIONSHIPS,
} from './seed-data.js';
import { buildStructuredFamilyTree } from './tree-layout.js';

describe('buildStructuredFamilyTree', () => {
  it('estructura correctamente a las 17 personas del seed con las 5 ramas en orden exacto', () => {
    const participants = SEED_PARTICIPANTS.map((name, i) => ({
      id: `id-${i}`,
      name,
      claimed: false,
    }));
    const idByName = new Map(participants.map((p) => [p.name, p.id]));

    const relationships = SEED_RELATIONSHIPS.map((r) => ({
      parentId: idByName.get(r.parentName)!,
      childId: idByName.get(r.childName)!,
      kind: r.kind,
      sortOrder: r.sortOrder,
    }));

    const couples = SEED_COUPLES.map((c) => ({
      aId: idByName.get(c.aName)!,
      bId: idByName.get(c.bName)!,
    }));

    const tree = buildStructuredFamilyTree(participants, relationships, couples);

    expect(tree.roots.matriarch?.name).toBe('Elida');
    expect(tree.roots.stepPartner?.name).toBe('Álvaro');
    expect(tree.unlinked).toHaveLength(0);

    // Hijas de Elida en orden exacto de mayor a menor (izquierda a derecha)
    expect(tree.branches.map((b) => b.primaryMember.name)).toEqual([
      'Kattia',
      'Ericka',
      'Karen',
      'Andrea',
      'Natalie',
    ]);

    // Conexión simbólica punteada desde Álvaro a las 5 hijas
    expect(tree.branches.every((b) => b.hasStepLinkFromRoot)).toBe(true);

    // Parejas e hijos de cada rama
    expect(tree.branches[0]?.partner).toBeNull();
    expect(tree.branches[0]?.children.map((c) => c.name)).toEqual(['Alexander']);

    expect(tree.branches[1]?.partner).toBeNull();
    expect(tree.branches[1]?.children.map((c) => c.name)).toEqual(['Daniel', 'Mariangel']);

    expect(tree.branches[2]?.partner?.name).toBe('Leo');
    expect(tree.branches[2]?.children.map((c) => c.name)).toEqual(['Emma', 'Santiago']);

    expect(tree.branches[3]?.partner).toBeNull();
    expect(tree.branches[3]?.children).toEqual([]);

    expect(tree.branches[4]?.partner?.name).toBe('Rodrigo');
    expect(tree.branches[4]?.children.map((c) => c.name)).toEqual([
      'Mauricio',
      'Matías',
      'Sebastián',
    ]);
  });
});
