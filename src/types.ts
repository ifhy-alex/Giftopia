export interface TreeParticipant {
  id: string;
  name: string;
  claimed: boolean;
}

export interface TreeRelationship {
  parentId: string;
  childId: string;
  kind: 'parent' | 'step';
  sortOrder: number;
}

export interface TreeCouple {
  aId: string;
  bId: string;
}

export interface TreeResponse {
  participants: TreeParticipant[];
  relationships: TreeRelationship[];
  couples: TreeCouple[];
  settings: {
    budgetMin: number;
    budgetMax: number;
    currency: string;
    drawn: boolean;
  };
  sessionParticipantId: string | null;
}

export interface ClaimResponse {
  ok: boolean;
  participantId: string;
  participantName: string;
  recoveryCode: string;
}

export interface RecoverResponse {
  ok: boolean;
  participantId: string;
  participantName: string;
}

export interface MeResponse {
  id: string;
  name: string;
  wish: string;
  wishUpdatedAt: string | null;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawn: boolean;
  drawnAt: string | null;
  recipient: {
    name: string;
    wish: string | null;
    wishUpdatedAt: string | null;
  } | null;
}

export interface AdminParticipant {
  id: string;
  name: string;
  createdAt: string;
}

export interface AdminExclusion {
  giverId: string;
  receiverId: string;
}

export interface AdminClaim {
  participantId: string;
  claimedAt: string;
}

export interface AdminSettings {
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawnAt: string | null;
}

export interface AdminState {
  participants: AdminParticipant[];
  relationships: TreeRelationship[];
  couples: TreeCouple[];
  exclusions: AdminExclusion[];
  claims: AdminClaim[];
  settings: AdminSettings;
  hasDraw: boolean;
}
