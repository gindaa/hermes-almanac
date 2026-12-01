import type { GameId, StoredEnvelope } from '../types.ts';

export const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
export const STORAGE_VERSION = 2;
export const ACTIVE_SESSION_STORAGE_KEY = 'scoreboard:active-session:v1';

export interface EphemeralStorageOptions {
  ttlMs?: number;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

export interface LoadedSession<T> {
  data: T;
  savedAt: number;
  expiresAt: number;
}

export interface EphemeralStorage {
  save: <T>(gameId: GameId, data: T, now?: number) => StoredEnvelope<T> | null;
  load: <T>(
    expectedGameId: GameId,
    validator: (value: unknown) => value is T,
    now?: number,
  ) => LoadedSession<T> | null;
  clear: () => void;
  getRemainingMs: (now?: number) => number | null;
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isEnvelopeShape(value: unknown): value is StoredEnvelope<unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.version === STORAGE_VERSION &&
    typeof candidate.gameId === 'string' &&
    typeof candidate.savedAt === 'number' &&
    Number.isFinite(candidate.savedAt) &&
    typeof candidate.expiresAt === 'number' &&
    Number.isFinite(candidate.expiresAt) &&
    'data' in candidate
  );
}

/**
 * Creates a defensive localStorage wrapper with sliding 24-hour TTL expiration.
 * Degrades cleanly to no-op when storage is blocked or corrupted.
 */
export function createEphemeralStorage(
  storageKey = ACTIVE_SESSION_STORAGE_KEY,
  options: EphemeralStorageOptions = {},
): EphemeralStorage {
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const resolveStorage = () =>
    options.storage !== undefined ? options.storage : getDefaultStorage();

  const clear = () => {
    const store = resolveStorage();
    if (!store) return;
    try {
      store.removeItem(storageKey);
    } catch {
      // Ignore storage access errors (private mode / blocked storage)
    }
  };

  const readRawEnvelope = (): StoredEnvelope<unknown> | null => {
    const store = resolveStorage();
    if (!store) return null;
    try {
      const raw = store.getItem(storageKey);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!isEnvelopeShape(parsed)) {
        clear();
        return null;
      }
      return parsed;
    } catch {
      clear();
      return null;
    }
  };

  const save = <T,>(
    gameId: GameId,
    data: T,
    now = Date.now(),
  ): StoredEnvelope<T> | null => {
    const envelope: StoredEnvelope<T> = {
      version: STORAGE_VERSION,
      gameId,
      savedAt: now,
      expiresAt: now + ttlMs,
      data,
    };
    const store = resolveStorage();
    if (!store) return null;
    try {
      store.setItem(storageKey, JSON.stringify(envelope));
      return envelope;
    } catch {
      return null;
    }
  };

  const load = <T,>(
    expectedGameId: GameId,
    validator: (value: unknown) => value is T,
    now = Date.now(),
  ): LoadedSession<T> | null => {
    const envelope = readRawEnvelope();
    if (!envelope) return null;

    if (now >= envelope.expiresAt) {
      clear();
      return null;
    }

    if (envelope.gameId !== expectedGameId || !validator(envelope.data)) {
      clear();
      return null;
    }

    return {
      data: envelope.data,
      savedAt: envelope.savedAt,
      expiresAt: envelope.expiresAt,
    };
  };

  const getRemainingMs = (now = Date.now()): number | null => {
    const envelope = readRawEnvelope();
    if (!envelope) return null;
    const remaining = envelope.expiresAt - now;
    if (remaining <= 0) {
      clear();
      return null;
    }
    return remaining;
  };

  return { save, load, clear, getRemainingMs };
}

export function formatRemainingTtl(remainingMs: number | null): string {
  if (remainingMs === null || remainingMs <= 0) return 'Session expired';
  const totalMinutes = Math.max(1, Math.floor(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m left`;
  if (minutes === 0) return `${hours}h left`;
  return `${hours}h ${minutes}m left`;
}
