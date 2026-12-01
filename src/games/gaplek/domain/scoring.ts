import type {
  CompletedMatchRecord,
  CreateGaplekSessionParams,
  FinishType,
  GaplekParticipant,
  GaplekRules,
  GaplekScoreEntry,
  GaplekSession,
  ParticipantStanding,
  ScoreDraftInput,
  ScoreEntryPreview,
} from './types.ts';

export const MAX_DOMINO_PIPS = 168;
export const MIN_DOMINO_PIPS = 1;
export const MIN_TARGET_SCORE = 10;
export const MAX_TARGET_SCORE = 9999;
export const MIN_MULTIPLIER = 1;
export const MAX_MULTIPLIER = 10;

export const DEFAULT_GAPLEK_RULES: GaplekRules = {
  targetScore: 100,
  balakMultiplier: 2,
  doubleBlankMultiplier: 3,
};

let idCounter = 0;

function createId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

function sanitizeRules(rules: GaplekRules): GaplekRules {
  const target = Math.trunc(rules.targetScore);
  const balak = Math.trunc(rules.balakMultiplier);
  const doubleBlank = Math.trunc(rules.doubleBlankMultiplier);

  if (!Number.isFinite(target) || target < MIN_TARGET_SCORE || target > MAX_TARGET_SCORE) {
    throw new Error(
      `Target score must be an integer between ${MIN_TARGET_SCORE} and ${MAX_TARGET_SCORE}.`,
    );
  }
  if (!Number.isFinite(balak) || balak < MIN_MULTIPLIER || balak > MAX_MULTIPLIER) {
    throw new Error(`Balak multiplier must be between ${MIN_MULTIPLIER} and ${MAX_MULTIPLIER}.`);
  }
  if (
    !Number.isFinite(doubleBlank) ||
    doubleBlank < MIN_MULTIPLIER ||
    doubleBlank > MAX_MULTIPLIER
  ) {
    throw new Error(
      `Double-blank multiplier must be between ${MIN_MULTIPLIER} and ${MAX_MULTIPLIER}.`,
    );
  }

  return {
    targetScore: target,
    balakMultiplier: balak,
    doubleBlankMultiplier: doubleBlank,
  };
}

export function createGaplekSession(params: CreateGaplekSessionParams): GaplekSession {
  const now = params.now ?? Date.now();
  const rules = sanitizeRules(params.rules);

  if (params.mode === 'partners' && params.participants.length !== 2) {
    throw new Error('2v2 Partners mode requires exactly 2 teams.');
  }
  if (
    params.mode === 'individual' &&
    (params.participants.length < 2 || params.participants.length > 4)
  ) {
    throw new Error('Individual mode requires between 2 and 4 players.');
  }

  const participants: GaplekParticipant[] = params.participants.map((raw, index) => {
    const fallbackName =
      params.mode === 'partners'
        ? `Team ${String.fromCharCode(65 + index)}`
        : `Player ${index + 1}`;
    const trimmedName = raw.name.trim();
    const base: GaplekParticipant = {
      id: `p_${index + 1}`,
      name: trimmedName || fallbackName,
    };
    if (params.mode === 'partners' && raw.members) {
      const m1 = raw.members[0].trim();
      const m2 = raw.members[1].trim();
      if (m1 || m2) {
        base.members = [m1 || `P${index * 2 + 1}`, m2 || `P${index * 2 + 2}`];
      }
    }
    return base;
  });

  return {
    id: createId('match'),
    mode: params.mode,
    rules,
    participants,
    currentMatchNumber: 1,
    entries: [],
    completedMatches: [],
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
}

export function getMultiplierForFinish(finishType: FinishType, rules: GaplekRules): number {
  switch (finishType) {
    case 'normal':
      return 1;
    case 'balak':
      return rules.balakMultiplier;
    case 'double_blank':
      return rules.doubleBlankMultiplier;
  }
}

export function getParticipantTotalsMap(session: GaplekSession): Map<string, number> {
  const totals = new Map<string, number>();
  for (const participant of session.participants) {
    totals.set(participant.id, 0);
  }
  for (const entry of session.entries) {
    totals.set(entry.participantId, (totals.get(entry.participantId) ?? 0) + entry.pointsAdded);
  }
  return totals;
}

function getCurrentMatchOutcome(session: GaplekSession): {
  totalsMap: Map<string, number>;
  leaderIds: string[];
  bustedIds: string[];
  dangerIds: string[];
  lowestTotal: number;
  sortedTotals: number[];
} {
  const totalsMap = getParticipantTotalsMap(session);
  const sortedTotals = session.participants
    .map((p) => totalsMap.get(p.id) ?? 0)
    .sort((a, b) => a - b);
  const lowestTotal = sortedTotals[0] ?? 0;

  const leaderIds: string[] = [];
  const bustedIds: string[] = [];
  const dangerIds: string[] = [];

  for (const participant of session.participants) {
    const total = totalsMap.get(participant.id) ?? 0;
    const isBusted = total >= session.rules.targetScore;
    const isLeader = total === lowestTotal && !isBusted;
    const isDanger = !isBusted && total / session.rules.targetScore >= 0.75;

    if (isLeader) leaderIds.push(participant.id);
    if (isBusted) bustedIds.push(participant.id);
    if (isDanger) dangerIds.push(participant.id);
  }

  if (leaderIds.length === 0 && session.participants.length > 0) {
    for (const participant of session.participants) {
      if ((totalsMap.get(participant.id) ?? 0) === lowestTotal) {
        leaderIds.push(participant.id);
      }
    }
  }

  return { totalsMap, leaderIds, bustedIds, dangerIds, lowestTotal, sortedTotals };
}

export function computeSeriesStats(session: GaplekSession): {
  winsByParticipant: Map<string, number>;
  jebolByParticipant: Map<string, number>;
  totalTrackedMatches: number;
} {
  const winsByParticipant = new Map<string, number>();
  const jebolByParticipant = new Map<string, number>();

  for (const participant of session.participants) {
    winsByParticipant.set(participant.id, 0);
    jebolByParticipant.set(participant.id, 0);
  }

  for (const match of session.completedMatches) {
    for (const winnerId of match.winnerIds) {
      winsByParticipant.set(winnerId, (winsByParticipant.get(winnerId) ?? 0) + 1);
    }
    for (const bustedId of match.bustedIds) {
      jebolByParticipant.set(bustedId, (jebolByParticipant.get(bustedId) ?? 0) + 1);
    }
  }

  let totalTrackedMatches = session.completedMatches.length;

  if (session.status === 'finished') {
    const { leaderIds, bustedIds } = getCurrentMatchOutcome(session);
    for (const winnerId of leaderIds) {
      winsByParticipant.set(winnerId, (winsByParticipant.get(winnerId) ?? 0) + 1);
    }
    for (const bustedId of bustedIds) {
      jebolByParticipant.set(bustedId, (jebolByParticipant.get(bustedId) ?? 0) + 1);
    }
    totalTrackedMatches += 1;
  }

  return { winsByParticipant, jebolByParticipant, totalTrackedMatches };
}

export function computeStandings(session: GaplekSession): {
  standings: ParticipantStanding[];
  leaderIds: string[];
  bustedIds: string[];
  dangerIds: string[];
  totalTrackedMatches: number;
} {
  const { totalsMap, leaderIds, bustedIds, dangerIds, sortedTotals } =
    getCurrentMatchOutcome(session);
  const { winsByParticipant, jebolByParticipant, totalTrackedMatches } =
    computeSeriesStats(session);

  const lastDeltaByParticipant = new Map<string, number>();
  for (const entry of session.entries) {
    lastDeltaByParticipant.set(entry.participantId, entry.pointsAdded);
  }

  const leaderSet = new Set(leaderIds);
  const bustedSet = new Set(bustedIds);
  const dangerSet = new Set(dangerIds);

  const standings: ParticipantStanding[] = session.participants.map((participant) => {
    const total = totalsMap.get(participant.id) ?? 0;
    const rank = sortedTotals.findIndex((score) => score === total) + 1;
    const isBusted = bustedSet.has(participant.id);
    const isLeader = leaderSet.has(participant.id);
    const isDanger = dangerSet.has(participant.id);
    const remainingToBust = Math.max(0, session.rules.targetScore - total);

    return {
      participant,
      total,
      rank,
      isLeader,
      isBusted,
      isDanger,
      remainingToBust,
      lastDelta: lastDeltaByParticipant.get(participant.id) ?? null,
      matchesWon: winsByParticipant.get(participant.id) ?? 0,
      jebolCount: jebolByParticipant.get(participant.id) ?? 0,
    };
  });

  return { standings, leaderIds, bustedIds, dangerIds, totalTrackedMatches };
}

function validatePipValue(value: number): string | null {
  if (
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < MIN_DOMINO_PIPS ||
    value > MAX_DOMINO_PIPS
  ) {
    return `Enter a whole number between ${MIN_DOMINO_PIPS} and ${MAX_DOMINO_PIPS}.`;
  }
  return null;
}

export function previewScoreEntry(
  session: GaplekSession,
  draft: ScoreDraftInput,
): ScoreEntryPreview {
  const multiplier = getMultiplierForFinish(draft.finishType, session.rules);
  const totals = getParticipantTotalsMap(session);
  const previousTotal = totals.get(draft.participantId) ?? 0;

  if (!session.participants.some((p) => p.id === draft.participantId)) {
    return {
      valid: false,
      error: 'Select a valid player or team.',
      multiplier,
      pointsAdded: 0,
      previousTotal,
      totalAfter: previousTotal,
      wouldBust: false,
    };
  }

  const pipError = validatePipValue(draft.rawPips);
  if (pipError) {
    return {
      valid: false,
      error: pipError,
      multiplier,
      pointsAdded: 0,
      previousTotal,
      totalAfter: previousTotal,
      wouldBust: false,
    };
  }

  const pointsAdded = draft.rawPips * multiplier;
  const totalAfter = previousTotal + pointsAdded;

  return {
    valid: true,
    error: null,
    multiplier,
    pointsAdded,
    previousTotal,
    totalAfter,
    wouldBust: totalAfter >= session.rules.targetScore,
  };
}

export function applyScoreEntry(
  session: GaplekSession,
  draft: ScoreDraftInput,
  now = Date.now(),
): GaplekSession {
  if (session.status === 'finished') {
    throw new Error('Cannot add scores to a finished match.');
  }
  const preview = previewScoreEntry(session, draft);
  if (!preview.valid) {
    throw new Error(preview.error ?? 'Invalid score entry.');
  }

  const entry: GaplekScoreEntry = {
    id: createId('entry'),
    entryNumber: session.entries.length + 1,
    participantId: draft.participantId,
    finishType: draft.finishType,
    rawPips: draft.rawPips,
    multiplier: preview.multiplier,
    pointsAdded: preview.pointsAdded,
    totalAfter: preview.totalAfter,
    createdAt: now,
  };

  return {
    ...session,
    entries: [...session.entries, entry],
    status: preview.wouldBust ? 'finished' : 'active',
    updatedAt: now,
  };
}

export function recomputeSessionFromEntries(
  session: GaplekSession,
  entries: GaplekScoreEntry[],
  now = Date.now(),
): GaplekSession {
  const runningTotals = new Map<string, number>();
  for (const participant of session.participants) {
    runningTotals.set(participant.id, 0);
  }

  const normalizedEntries: GaplekScoreEntry[] = entries.map((entry, index) => {
    const nextTotal = (runningTotals.get(entry.participantId) ?? 0) + entry.pointsAdded;
    runningTotals.set(entry.participantId, nextTotal);
    return {
      ...entry,
      entryNumber: index + 1,
      totalAfter: nextTotal,
    };
  });

  let hasBusted = false;
  for (const total of runningTotals.values()) {
    if (total >= session.rules.targetScore) {
      hasBusted = true;
      break;
    }
  }

  return {
    ...session,
    entries: normalizedEntries,
    status: hasBusted ? 'finished' : 'active',
    updatedAt: now,
  };
}

export function undoLastEntry(session: GaplekSession, now = Date.now()): GaplekSession {
  if (session.entries.length === 0) return session;
  return recomputeSessionFromEntries(session, session.entries.slice(0, -1), now);
}

export function deleteScoreEntry(
  session: GaplekSession,
  entryId: string,
  now = Date.now(),
): GaplekSession {
  const filtered = session.entries.filter((entry) => entry.id !== entryId);
  if (filtered.length === session.entries.length) return session;
  return recomputeSessionFromEntries(session, filtered, now);
}

export function startNextMatch(session: GaplekSession, now = Date.now()): GaplekSession {
  let completedMatches = session.completedMatches;

  if (session.status === 'finished') {
    const { totalsMap, leaderIds, bustedIds } = getCurrentMatchOutcome(session);
    const finalTotals: Record<string, number> = {};
    for (const participant of session.participants) {
      finalTotals[participant.id] = totalsMap.get(participant.id) ?? 0;
    }

    const record: CompletedMatchRecord = {
      matchNumber: session.currentMatchNumber,
      winnerIds: leaderIds,
      bustedIds,
      finalTotals,
      completedAt: now,
    };
    completedMatches = [...completedMatches, record];
  }

  return {
    ...session,
    currentMatchNumber: session.currentMatchNumber + 1,
    entries: [],
    completedMatches,
    status: 'active',
    updatedAt: now,
  };
}

export function resetCurrentMatchOnly(
  session: GaplekSession,
  now = Date.now(),
): GaplekSession {
  return {
    ...session,
    entries: [],
    status: 'active',
    updatedAt: now,
  };
}

export function isValidGaplekSession(value: unknown): value is GaplekSession {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Record<string, unknown>;
  if (
    typeof s.id !== 'string' ||
    (s.mode !== 'individual' && s.mode !== 'partners') ||
    (s.status !== 'active' && s.status !== 'finished') ||
    typeof s.currentMatchNumber !== 'number' ||
    !Number.isInteger(s.currentMatchNumber) ||
    s.currentMatchNumber < 1 ||
    !Array.isArray(s.participants) ||
    !Array.isArray(s.entries) ||
    !Array.isArray(s.completedMatches) ||
    typeof s.rules !== 'object' ||
    s.rules === null
  ) {
    return false;
  }

  const rules = s.rules as Record<string, unknown>;
  if (
    typeof rules.targetScore !== 'number' ||
    typeof rules.balakMultiplier !== 'number' ||
    typeof rules.doubleBlankMultiplier !== 'number'
  ) {
    return false;
  }

  if (s.participants.length < 2 || s.participants.length > 4) return false;
  for (const p of s.participants) {
    if (typeof p !== 'object' || p === null) return false;
    const part = p as Record<string, unknown>;
    if (typeof part.id !== 'string' || typeof part.name !== 'string') return false;
  }

  return true;
}

export function formatFinishLabel(finishType: FinishType, multiplier: number): string {
  switch (finishType) {
    case 'normal':
      return 'Normal (1×)';
    case 'balak':
      return `Balak (${multiplier}×)`;
    case 'double_blank':
      return `0-0 (${multiplier}×)`;
  }
}
