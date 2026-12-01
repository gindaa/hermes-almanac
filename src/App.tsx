import { useEffect, useMemo, useState } from 'react';
import { Clock, LayoutGrid, Settings } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog.tsx';
import { GameSelection } from './components/GameSelection.tsx';
import { SettingsModal } from './components/SettingsModal.tsx';
import { GAME_CATALOG } from './core/registry.ts';
import {
  ACTIVE_SESSION_STORAGE_KEY,
  createEphemeralStorage,
  formatRemainingTtl,
} from './core/storage/ephemeralStorage.ts';
import {
  THEME_STORAGE_KEY,
  applyThemeToDocument,
  readStoredTheme,
  setThemePreference,
  type ThemePreference,
} from './core/theme/themeController.ts';
import type { GameId } from './core/types.ts';
import { gaplekGameModule } from './games/gaplek/index.ts';
import {
  applyScoreEntry,
  computeStandings,
  createGaplekSession,
  deleteScoreEntry,
  resetCurrentMatchOnly,
  startNextMatch,
  undoLastEntry,
} from './games/gaplek/domain/scoring.ts';
import type {
  CreateGaplekSessionParams,
  GaplekSession,
  ScoreDraftInput,
} from './games/gaplek/domain/types.ts';
import { MatchSetup } from './games/gaplek/ui/MatchSetup.tsx';
import { ScoreboardView } from './games/gaplek/ui/ScoreboardView.tsx';

export function App() {
  const storage = useMemo(() => createEphemeralStorage(ACTIVE_SESSION_STORAGE_KEY), []);

  const [session, setSession] = useState<GaplekSession | null>(() => {
    const loaded = storage.load('gaplek', gaplekGameModule.isValidSession);
    return loaded ? loaded.data : null;
  });
  const [selectedGameId, setSelectedGameId] = useState<GameId | null>(() =>
    session ? 'gaplek' : null,
  );
  const [remainingTtlMs, setRemainingTtlMs] = useState<number | null>(() =>
    storage.getRemainingMs(),
  );
  const [themePreference, setThemePref] = useState<ThemePreference>(() =>
    readStoredTheme(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetDestination, setResetDestination] = useState<'games' | 'setup'>('games');
  const [announcement, setAnnouncement] = useState('');

  // Cross-tab synchronization for theme and active session
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        const nextTheme = readStoredTheme();
        setThemePref(nextTheme);
        applyThemeToDocument(nextTheme);
      }
      if (event.key === ACTIVE_SESSION_STORAGE_KEY) {
        const loaded = storage.load('gaplek', gaplekGameModule.isValidSession);
        setSession(loaded ? loaded.data : null);
        setRemainingTtlMs(storage.getRemainingMs());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [storage]);

  const persistSession = (next: GaplekSession | null) => {
    setSession(next);
    if (next) {
      storage.save('gaplek', next);
      setRemainingTtlMs(storage.getRemainingMs());
    } else {
      storage.clear();
      setRemainingTtlMs(null);
    }
  };

  const handleThemeChange = (pref: ThemePreference) => {
    setThemePref(pref);
    setThemePreference(pref);
  };

  const handleSelectGame = (gameId: GameId) => {
    setSelectedGameId(gameId);
  };

  const handleResumeActiveMatch = () => {
    if (session) {
      setSelectedGameId('gaplek');
    }
  };

  const handleStartMatch = (params: CreateGaplekSessionParams) => {
    const created = createGaplekSession(params);
    persistSession(created);
    setSelectedGameId('gaplek');
    setAnnouncement('Gaplek match started.');
  };

  const handleAddScore = (draft: ScoreDraftInput) => {
    if (!session) return;
    const next = applyScoreEntry(session, draft);
    persistSession(next);
    const added = next.entries[next.entries.length - 1];
    const targetName =
      next.participants.find((p) => p.id === draft.participantId)?.name ?? 'Player';

    if (next.status === 'finished') {
      const { leaderIds, standings } = computeStandings(next);
      const winners = standings
        .filter((s) => leaderIds.includes(s.participant.id))
        .map((s) => s.participant.name)
        .join(' and ');
      setAnnouncement(
        `Added ${added.pointsAdded} to ${targetName}. Match #${next.currentMatchNumber} over! ${winners} wins.`,
      );
    } else {
      setAnnouncement(
        `Added ${added.pointsAdded} to ${targetName}, total ${added.totalAfter}.`,
      );
    }
  };

  const handleUndoLast = () => {
    if (!session || session.entries.length === 0) return;
    const next = undoLastEntry(session);
    persistSession(next);
    setAnnouncement('Undid last score entry.');
  };

  const handleDeleteEntry = (entryId: string) => {
    if (!session) return;
    const next = deleteScoreEntry(session, entryId);
    persistSession(next);
    setAnnouncement('Score entry deleted and totals recalculated.');
  };

  const handleNextMatch = () => {
    if (!session) return;
    const next = startNextMatch(session);
    persistSession(next);
    setAnnouncement(`Started Match #${next.currentMatchNumber}.`);
  };

  const handleClearCurrentMatchPoints = () => {
    if (!session) return;
    const next = resetCurrentMatchOnly(session);
    persistSession(next);
    setSettingsOpen(false);
    setAnnouncement(`Cleared points for Match #${next.currentMatchNumber}.`);
  };

  const handleResetMatch = () => {
    persistSession(null);
    setResetConfirmOpen(false);
    setSettingsOpen(false);
    if (resetDestination === 'games') {
      setSelectedGameId(null);
    }
    setAnnouncement('Match reset.');
  };

  const availableGameCount = GAME_CATALOG.filter((g) => g.available).length;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect
                x="5"
                y="2"
                width="14"
                height="20"
                rx="3"
                stroke="currentColor"
                strokeWidth="2"
              />
              <line
                x1="6"
                y1="12"
                x2="18"
                y2="12"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="9.5" cy="7" r="1.4" fill="currentColor" />
              <circle cx="14.5" cy="7" r="1.4" fill="currentColor" />
              <circle cx="12" cy="17" r="1.4" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">Game Scoreboard</h1>
            <div className="brand-meta">
              {selectedGameId !== null ? (
                <span className="pill pill-primary">{gaplekGameModule.metadata.name}</span>
              ) : (
                <span className="pill">
                  {availableGameCount} {availableGameCount === 1 ? 'game' : 'games'} available
                </span>
              )}
              {session ? (
                <span className="pill">
                  <Clock size={12} aria-hidden="true" />
                  <span>Saved locally · {formatRemainingTtl(remainingTtlMs)}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="header-actions">
          {selectedGameId !== null ? (
            <button
              type="button"
              className="btn btn-secondary"
              aria-label="Back to Game Selection"
              onClick={() => setSelectedGameId(null)}
            >
              <LayoutGrid size={18} aria-hidden="true" />
              <span>Games</span>
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-secondary"
            aria-label="Open Settings and Match Info"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={18} aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <main>
        {selectedGameId === null ? (
          <GameSelection
            activeSession={session}
            remainingTtlMs={remainingTtlMs}
            onSelectGame={handleSelectGame}
            onResumeActiveMatch={handleResumeActiveMatch}
          />
        ) : session ? (
          <ScoreboardView
            session={session}
            onAddScore={handleAddScore}
            onUndoLastEntry={handleUndoLast}
            onDeleteEntry={handleDeleteEntry}
            onNextMatch={handleNextMatch}
            onNewSetup={() => {
              setResetDestination('setup');
              setResetConfirmOpen(true);
            }}
          />
        ) : (
          <MatchSetup
            onStartMatch={handleStartMatch}
            onBackToGames={() => setSelectedGameId(null)}
          />
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themePreference={themePreference}
        onChangeTheme={handleThemeChange}
        hasActiveSession={session !== null}
        rules={session ? session.rules : null}
        currentMatchNumber={session ? session.currentMatchNumber : 1}
        completedMatchCount={session ? session.completedMatches.length : 0}
        hasCurrentEntries={session ? session.entries.length > 0 : false}
        remainingTtlMs={remainingTtlMs}
        onClearCurrentMatchPoints={handleClearCurrentMatchPoints}
        onRequestResetMatch={() => {
          setSettingsOpen(false);
          setResetDestination('games');
          setResetConfirmOpen(true);
        }}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Reset current match?"
        description="This will clear all match history, scores, and players so you can start fresh."
        cancelLabel="Keep Match"
        confirmLabel="Reset Match"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={handleResetMatch}
      />

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}

export default App;
