export type GameId = 'gaplek' | (string & {});

export interface GameMetadata {
  id: GameId;
  name: string;
  tagline: string;
  description: string;
  playerRange: string;
  accentLabel: string;
  available: boolean;
}

export interface GameModule<TSession> {
  metadata: GameMetadata;
  isValidSession: (value: unknown) => value is TSession;
}

export interface StoredEnvelope<T> {
  version: number;
  gameId: GameId;
  savedAt: number;
  expiresAt: number;
  data: T;
}
