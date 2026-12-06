export interface TreeParticipantNode {
  id: string;
  name: string;
  claimed: boolean;
}

export interface TreeRelationshipEdge {
  parentId: string;
  childId: string;
  kind: 'parent' | 'step';
  sortOrder: number;
}

export interface TreeCoupleEdge {
  aId: string;
  bId: string;
}

export interface BranchPalette {
  key: string;
  bg: string;
  badgeBg: string;
  stroke: string;
  label: string;
}

export const BRANCH_PALETTES: readonly BranchPalette[] = [
  {
    key: 'pine',
    bg: '#DDF3E4',
    badgeBg: '#2F855A',
    stroke: '#2F855A',
    label: 'Familia 1',
  },
  {
    key: 'cranberry',
    bg: '#FDE2E4',
    badgeBg: '#C53030',
    stroke: '#C53030',
    label: 'Familia 2',
  },
  {
    key: 'gold',
    bg: '#FEF3C7',
    badgeBg: '#B7791F',
    stroke: '#B7791F',
    label: 'Familia 3',
  },
  {
    key: 'plum',
    bg: '#EDE9FE',
    badgeBg: '#6B46C1',
    stroke: '#6B46C1',
    label: 'Familia 4',
  },
  {
    key: 'winter',
    bg: '#DBEAFE',
    badgeBg: '#1D4ED8',
    stroke: '#1D4ED8',
    label: 'Familia 5',
  },
];

export const ROOT_PALETTE: BranchPalette = {
  key: 'root',
  bg: '#FDE68A',
  badgeBg: '#92400E',
  stroke: '#92400E',
  label: 'Cabeza de familia',
};

export interface FamilyBranchGroup {
  id: string;
  palette: BranchPalette;
  primaryMember: TreeParticipantNode;
  partner: TreeParticipantNode | null;
  children: TreeParticipantNode[];
}

export interface StructuredFamilyTree {
  roots: {
    matriarch: TreeParticipantNode | null;
    partner: TreeParticipantNode | null;
  };
  branches: FamilyBranchGroup[];
  unlinked: TreeParticipantNode[];
}

/**
 * Agrupa los integrantes en núcleos familiares claros y ordenados (sin conexiones simbólicas).
 */
export function buildStructuredFamilyTree(
  participants: readonly TreeParticipantNode[],
  relationships: readonly TreeRelationshipEdge[],
  couples: readonly TreeCoupleEdge[],
): StructuredFamilyTree {
  const byId = new Map(participants.map((p) => [p.id, p]));

  const partnerOf = new Map<string, string>();
  for (const c of couples) {
    if (byId.has(c.aId) && byId.has(c.bId)) {
      if (!partnerOf.has(c.aId)) partnerOf.set(c.aId, c.bId);
      if (!partnerOf.has(c.bId)) partnerOf.set(c.bId, c.aId);
    }
  }

  // Solo relaciones directas 'parent'
  const parentRels = relationships.filter(
    (r) => r.kind === 'parent' && byId.has(r.parentId) && byId.has(r.childId),
  );

  const directChildrenByParent = new Map<string, TreeRelationshipEdge[]>();
  const hasDirectParent = new Set<string>();

  for (const rel of parentRels) {
    hasDirectParent.add(rel.childId);
    const list = directChildrenByParent.get(rel.parentId) ?? [];
    list.push(rel);
    directChildrenByParent.set(rel.parentId, list);
  }

  for (const list of directChildrenByParent.values()) {
    list.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  let matriarch: TreeParticipantNode | null = null;
  let bestChildCount = 0;

  for (const p of participants) {
    if (hasDirectParent.has(p.id)) continue;
    const count = (directChildrenByParent.get(p.id) ?? []).length;
    if (count > bestChildCount) {
      bestChildCount = count;
      matriarch = p;
    }
  }

  const usedIds = new Set<string>();
  let rootPartner: TreeParticipantNode | null = null;

  if (matriarch) {
    usedIds.add(matriarch.id);
    const partnerId = partnerOf.get(matriarch.id);
    if (partnerId && byId.has(partnerId)) {
      rootPartner = byId.get(partnerId)!;
      usedIds.add(rootPartner.id);
    }
  }

  const branches: FamilyBranchGroup[] = [];

  if (matriarch) {
    const firstGenEdges = directChildrenByParent.get(matriarch.id) ?? [];

    firstGenEdges.forEach((edge, idx) => {
      const member = byId.get(edge.childId);
      if (!member || usedIds.has(member.id)) return;
      usedIds.add(member.id);

      const palette = BRANCH_PALETTES[idx % BRANCH_PALETTES.length]!;
      const partnerId = partnerOf.get(member.id);
      const partner =
        partnerId && !usedIds.has(partnerId) && byId.has(partnerId)
          ? byId.get(partnerId)!
          : null;

      if (partner) {
        usedIds.add(partner.id);
      }

      const childEdges = [
        ...(directChildrenByParent.get(member.id) ?? []),
        ...(partner ? (directChildrenByParent.get(partner.id) ?? []) : []),
      ].sort((a, b) => a.sortOrder - b.sortOrder);

      const children: TreeParticipantNode[] = [];
      for (const ce of childEdges) {
        if (usedIds.has(ce.childId)) continue;
        const childNode = byId.get(ce.childId);
        if (childNode) {
          usedIds.add(childNode.id);
          children.push(childNode);
        }
      }

      branches.push({
        id: member.id,
        palette,
        primaryMember: member,
        partner,
        children,
      });
    });
  }

  const unlinked = participants.filter((p) => !usedIds.has(p.id));

  return {
    roots: { matriarch, partner: rootPartner },
    branches,
    unlinked,
  };
}
