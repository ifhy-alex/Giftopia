export interface AdminParticipant {
  id: string;
  name: string;
  link: string;
  createdAt: string;
}

export interface AdminExclusion {
  giverId: string;
  receiverId: string;
}

export interface AdminSettings {
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawnAt: string | null;
}

export interface AdminState {
  participants: AdminParticipant[];
  exclusions: AdminExclusion[];
  settings: AdminSettings;
  hasDraw: boolean;
}

export interface MeResponse {
  name: string;
  wish: string;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  drawn: boolean;
  drawnAt: string | null;
  recipient: {
    name: string;
    wish: string | null;
  } | null;
}
