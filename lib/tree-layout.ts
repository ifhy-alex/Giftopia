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
    label: 'Rama 1',
  },
  {
    key: 'cranberry',
    bg: '#FDE2E4',
    badgeBg: '#C53030',
    stroke: '#C53030',
    label: 'Rama 2',
  },
  {
    key: 'gold',
    bg: '#FEF3C7',
    badgeBg: '#B7791F',
    stroke: '#B7791F',
    label: 'Rama 3',
  },
  {
    key: 'plum',
    bg: '#EDE9FE',
    badgeBg: '#6B46C1',
    stroke: '#6B46C1',
    label: 'Rama 4',
  },
  {
    key: 'winter',
    bg: '#DBEAFE',
    badgeBg: '#1D4ED8',
    stroke: '#1D4ED8',
    label: 'Rama 5',
  },
];

export const ROOT_PALETTE: BranchPalette = {
  key: 'root',
  bg: '#FDE68A',
  badgeBg: '#92400E',
  stroke: '#92400E',
  label: 'Raíz familiar',
};

export interface FamilyBranchGroup {
  id: string;
  palette: BranchPalette;
  primaryMember: TreeParticipantNode;
  partner: TreeParticipantNode | null;
  children: TreeParticipantNode[];
  hasStepLinkFromRoot: boolean;
}

export interface StructuredFamilyTree {
  roots: {
    matriarch: TreeParticipantNode | null;
    stepPartner: TreeParticipantNode | null;
  };
  branches: FamilyBranchGroup[];
  unlinked: TreeParticipantNode[];
}

/**
 * Construye la jerarquía familiar ordenada a partir de participantes, relaciones y parejas.
 * Respeta el orden `sortOrder` de izquierda a derecha / arriba a abajo y asigna un color a cada rama.
 */
export function buildStructuredFamilyTree(
  participants: readonly TreeParticipantNode[],
  relationships: readonly TreeRelationshipEdge[],
  couples: readonly TreeCoupleEdge[],
): StructuredFamilyTree {
  const byId = new Map(participants.map((p) => [p.id, p]));

  // Mapa de parejas bidireccional
  const partnerOf = new Map<string, string>();
  for (const c of couples) {
    if (byId.has(c.aId) && byId.has(c.bId)) {
      if (!partnerOf.has(c.aId)) partnerOf.set(c.aId, c.bId);
      if (!partnerOf.has(c.bId)) partnerOf.set(c.bId, c.aId);
    }
  }

  const parentRels = relationships.filter(
    (r) => r.kind === 'parent' && byId.has(r.parentId) && byId.has(r.childId),
  );
  const stepRels = relationships.filter(
    (r) => r.kind === 'step' && byId.has(r.parentId) && byId.has(r.childId),
  );

  // Hijos directos ('parent') por persona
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

  // Encontrar la raíz principal: persona sin padres directos y con más descendencia directa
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
  let stepPartner: TreeParticipantNode | null = null;

  if (matriarch) {
    usedIds.add(matriarch.id);
    const partnerId = partnerOf.get(matriarch.id);
    if (partnerId && byId.has(partnerId)) {
      stepPartner = byId.get(partnerId)!;
      usedIds.add(stepPartner.id);
    }
  }

  const stepChildIdsFromRoot = new Set<string>();
  if (stepPartner) {
    for (const r of stepRels) {
      if (r.parentId === stepPartner.id) {
        stepChildIdsFromRoot.add(r.childId);
      }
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

      // Hijos de esta rama (de member o de su pareja)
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
        hasStepLinkFromRoot: stepChildIdsFromRoot.has(member.id),
      });
    });
  }

  const unlinked = participants.filter((p) => !usedIds.has(p.id));

  return {
    roots: { matriarch, stepPartner },
    branches,
    unlinked,
  };
}
