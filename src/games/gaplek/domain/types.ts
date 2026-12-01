export type GaplekMode = 'individual' | 'partners';

export type FinishType = 'normal' | 'balak' | 'double_blank';

export interface GaplekRules {
  targetScore: number;
  balakMultiplier: number;
  doubleBlankMultiplier: number;
}

export interface GaplekParticipant {
  id: string;
  name: string;
  members?: [string, string];
}

export interface GaplekScoreEntry {
  id: string;
  entryNumber: number;
  participantId: string;
  finishType: FinishType;
  rawPips: number;
  multiplier: number;
  pointsAdded: number;
  totalAfter: number;
  createdAt: number;
}

export interface CompletedMatchRecord {
  matchNumber: number;
  winnerIds: string[];
  bustedIds: string[];
  finalTotals: Record<string, number>;
  completedAt: number;
}

export interface GaplekSession {
  id: string;
  mode: GaplekMode;
  rules: GaplekRules;
  participants: GaplekParticipant[];
  currentMatchNumber: number;
  entries: GaplekScoreEntry[];
  completedMatches: CompletedMatchRecord[];
  status: 'active' | 'finished';
  createdAt: number;
  updatedAt: number;
}

export interface CreateGaplekSessionParams {
  mode: GaplekMode;
  rules: GaplekRules;
  participants: Array<{
    name: string;
    members?: [string, string];
  }>;
  now?: number;
}

export interface ScoreDraftInput {
  participantId: string;
  finishType: FinishType;
  rawPips: number;
}

export interface ScoreEntryPreview {
  valid: boolean;
  error: string | null;
  multiplier: number;
  pointsAdded: number;
  previousTotal: number;
  totalAfter: number;
  wouldBust: boolean;
}

export interface ParticipantStanding {
  participant: GaplekParticipant;
  total: number;
  rank: number;
  isLeader: boolean;
  isBusted: boolean;
  isDanger: boolean;
  remainingToBust: number;
  lastDelta: number | null;
  matchesWon: number;
  jebolCount: number;
}
