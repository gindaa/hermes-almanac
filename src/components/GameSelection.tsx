import { ArrowRight, Clock, Layers, Play, Sparkles, Users } from 'lucide-react';
import { GAME_CATALOG } from '../core/registry.ts';
import { formatRemainingTtl } from '../core/storage/ephemeralStorage.ts';
import type { GameId } from '../core/types.ts';
import type { GaplekSession } from '../games/gaplek/domain/types.ts';

export interface GameSelectionProps {
  activeSession: GaplekSession | null;
  remainingTtlMs: number | null;
  onSelectGame: (gameId: GameId) => void;
  onResumeActiveMatch: () => void;
}

export function GameSelection({
  activeSession,
  remainingTtlMs,
  onSelectGame,
  onResumeActiveMatch,
}: GameSelectionProps) {
  return (
    <div className="game-selection-stack">
      <section aria-labelledby="game-selection-heading" className="setup-section">
        <h2 id="game-selection-heading" className="section-heading">
          Choose a Game
        </h2>
        <p className="field-hint" style={{ margin: 0, fontSize: 'var(--text-sm)' }}>
          Pick a score calculator below. Active matches stay saved locally for 24 hours without permanent history.
        </p>
      </section>

      <div className="game-grid">
        {GAME_CATALOG.filter((game) => game.available).map((game) => {
          const hasSavedGaplek = game.id === 'gaplek' && activeSession !== null;
          const entryCount = activeSession?.entries.length ?? 0;
          const completedCount = activeSession?.completedMatches.length ?? 0;
          const matchNumber = activeSession?.currentMatchNumber ?? 1;

          return (
            <article key={game.id} className="game-card game-card--featured">
              <div className="game-card-top">
                <div className="game-card-icon" aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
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
                <div className="game-card-badges">
                  <span className="pill pill-success">{game.accentLabel}</span>
                </div>
              </div>

              <div>
                <h3 className="game-card-title">{game.name}</h3>
                <p className="game-card-tagline">{game.tagline}</p>
                <p className="game-card-desc">{game.description}</p>
              </div>

              <div className="game-card-meta">
                <span className="pill">
                  <Users size={12} aria-hidden="true" />
                  <span>{game.playerRange}</span>
                </span>
                {hasSavedGaplek ? (
                  <span className="pill pill-primary">
                    <Clock size={12} aria-hidden="true" />
                    <span>
                      Match #{matchNumber} · {entryCount}{' '}
                      {entryCount === 1 ? 'score' : 'scores'}
                      {completedCount > 0 ? ` · ${completedCount} completed` : ''} ·{' '}
                      {formatRemainingTtl(remainingTtlMs)}
                    </span>
                  </span>
                ) : null}
              </div>

              <div className="game-card-actions">
                {hasSavedGaplek ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ inlineSize: '100%' }}
                    onClick={onResumeActiveMatch}
                  >
                    <Play size={18} aria-hidden="true" />
                    <span>Resume Match</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ inlineSize: '100%' }}
                    onClick={() => onSelectGame(game.id)}
                  >
                    <span>Play {game.name}</span>
                    <ArrowRight size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          );
        })}

        <article className="game-card game-card--placeholder" aria-label="Upcoming games">
          <div className="game-card-top">
            <div className="game-card-icon game-card-icon--muted" aria-hidden="true">
              <Layers size={22} />
            </div>
            <span className="pill">
              <Sparkles size={12} aria-hidden="true" />
              <span>Coming Soon</span>
            </span>
          </div>

          <div>
            <h3 className="game-card-title">More Games Coming Soon</h3>
            <p className="game-card-desc">
              This scoreboard is built to expand to more tabletop and card games next, while keeping Gaplek front and center.
            </p>
          </div>
        </article>
      </div>
    </div>
  );
}
