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
    eventDate: string;
    eventLabel: string;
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

export interface WishImage {
  fileName: string;
  url: string;
}

export interface MeResponse {
  id: string;
  name: string;
  recoveryCode?: string | null;
  envelopeOpened?: boolean;
  wish: string;
  wishImages: WishImage[];
  wishUpdatedAt: string | null;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  eventDate: string;
  eventLabel: string;
  drawn: boolean;
  drawnAt: string | null;
  possibleRecipients?: string[];
  recipient: {
    name: string;
    wish: string | null;
    wishImages: WishImage[];
    wishUpdatedAt: string | null;
  } | null;
}

export interface AdminParticipant {
  id: string;
  name: string;
  hasWish: boolean;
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
  eventDate: string;
  eventLabel: string;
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
