import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  AlertTriangle,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Undo2,
} from 'lucide-react';
import { ConfirmDialog } from '../../../components/ConfirmDialog.tsx';
import { computeStandings } from '../domain/scoring.ts';
import type {
  GaplekParticipant,
  GaplekScoreEntry,
  GaplekSession,
  ScoreDraftInput,
} from '../domain/types.ts';
import { QuickScoreModal, type QuickScoreModalHandle } from './QuickScoreModal.tsx';
import { ScoreLogTable } from './ScoreLogTable.tsx';

export interface ScoreboardViewProps {
  session: GaplekSession;
  onAddScore: (draft: ScoreDraftInput) => void;
  onUndoLastEntry: () => void;
  onDeleteEntry: (entryId: string) => void;
  onNextMatch: () => void;
  onNewSetup: () => void;
}

export function ScoreboardView({
  session,
  onAddScore,
  onUndoLastEntry,
  onDeleteEntry,
  onNextMatch,
  onNewSetup,
}: ScoreboardViewProps) {
  const quickScoreRef = useRef<QuickScoreModalHandle>(null);
  const [selectedParticipant, setSelectedParticipant] =
    useState<GaplekParticipant | null>(null);
  const [entryPendingDelete, setEntryPendingDelete] =
    useState<GaplekScoreEntry | null>(null);

  const { standings, leaderIds, bustedIds, totalTrackedMatches } =
    computeStandings(session);
  const leaderNames = standings
    .filter((item) => leaderIds.includes(item.participant.id))
    .map((item) => item.participant.name)
    .join(' & ');
  const bustedNames = standings
    .filter((item) => bustedIds.includes(item.participant.id))
    .map((item) => item.participant.name)
    .join(' & ');

  const nameById = new Map(session.participants.map((p) => [p.id, p.name]));
  const isFinished = session.status === 'finished';
  const selectedStanding = selectedParticipant
    ? standings.find((s) => s.participant.id === selectedParticipant.id)
    : undefined;

  return (
    <>
      <section className="card series-bar" aria-label="Match series scoreboard">
        <div className="series-bar-top">
          <div className="series-title-group">
            <span className="pill pill-primary tabular-nums">
              Match #{session.currentMatchNumber}
            </span>
            <span className="field-hint">
              {isFinished
                ? 'Match finished'
                : 'Tap any player card below to add score'}
            </span>
          </div>

          <div className="series-scoreboard" aria-label="Match wins tally">
            {standings.map((item) => (
              <span
                key={item.participant.id}
                className={`pill tabular-nums${item.matchesWon > 0 ? ' pill-success' : ''}`}
              >
                <Trophy size={12} aria-hidden="true" />
                <span>
                  {item.participant.name}: {item.matchesWon}
                </span>
              </span>
            ))}
          </div>
        </div>

        {session.completedMatches.length > 0 ? (
          <details className="match-history-details">
            <summary>
              <History size={15} aria-hidden="true" />
              <span>Match History ({session.completedMatches.length})</span>
            </summary>
            <ul className="match-history-list">
              {[...session.completedMatches].reverse().map((match) => {
                const winners = match.winnerIds
                  .map(
                    (id) =>
                      `${nameById.get(id) ?? 'Unknown'} (${match.finalTotals[id] ?? 0} pts)`,
                  )
                  .join(' & ');
                const busted = match.bustedIds
                  .map(
                    (id) =>
                      `${nameById.get(id) ?? 'Unknown'} (${match.finalTotals[id] ?? 0} pts)`,
                  )
                  .join(' & ');
                return (
                  <li key={match.matchNumber} className="tabular-nums">
                    <strong>Match #{match.matchNumber}</strong> · Winner: {winners} ·
                    Jebol: {busted}
                  </li>
                );
              })}
            </ul>
          </details>
        ) : null}
      </section>

      {isFinished ? (
        <section className="match-banner" aria-label="Match result">
          <div>
            <h2 className="match-banner-title">
              <Trophy size={20} aria-hidden="true" />
              <span>
                Match #{session.currentMatchNumber} Over — {leaderNames}{' '}
                {leaderIds.length > 1 ? 'Tie for Win!' : 'Wins!'}
              </span>
            </h2>
            <p className="match-banner-desc">
              {bustedNames} hit the {session.rules.targetScore}-point Jebol limit.
            </p>
          </div>
          <div className="match-banner-actions">
            <button type="button" className="btn btn-primary" onClick={onNextMatch}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Next Match (Match #{session.currentMatchNumber + 1})</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={onNewSetup}>
              <RotateCcw size={16} aria-hidden="true" />
              <span>New Setup</span>
            </button>
          </div>
        </section>
      ) : null}

      <section aria-label="Current standings" className="standings-grid">
        {standings.map((item) => {
          const progressPct = Math.min(
            100,
            Math.round((item.total / session.rules.targetScore) * 100),
          );

          let cardClass = 'score-card';
          if (!isFinished) cardClass += ' score-card--interactive';
          if (item.isBusted) cardClass += ' score-card--busted';
          else if (item.isDanger) cardClass += ' score-card--warning';
          else if (item.isLeader && session.entries.length > 0)
            cardClass += ' score-card--leader';

          const cardBody = (
            <>
              <div className="score-card-head">
                <div>
                  <h2 className="score-card-name">{item.participant.name}</h2>
                  {item.participant.members ? (
                    <div className="score-card-sub">
                      {item.participant.members[0]} &amp; {item.participant.members[1]}
                    </div>
                  ) : null}
                </div>
                <div className="score-card-badges">
                  {totalTrackedMatches > 0 || item.matchesWon > 0 ? (
                    <span className="pill pill-success tabular-nums">
                      <Trophy size={12} aria-hidden="true" />
                      <span>{item.matchesWon}W</span>
                    </span>
                  ) : null}
                  <span className="pill tabular-nums">#{item.rank}</span>
                </div>
              </div>

              <div className="score-card-value-row">
                <span className="score-number tabular-nums">{item.total}</span>
                <span className="score-target tabular-nums">
                  / {session.rules.targetScore}
                </span>
              </div>

              <div className="progress-track" aria-hidden="true">
                <div
                  className="progress-fill"
                  style={{ inlineSize: `${progressPct}%` }}
                />
              </div>

              <div className="score-card-foot">
                {item.isBusted ? (
                  <span className="pill pill-danger">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>JEBOL</span>
                  </span>
                ) : item.isDanger ? (
                  <span className="pill pill-warning">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>Danger · {item.remainingToBust} left</span>
                  </span>
                ) : (
                  <span className="pill pill-success">
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>{item.remainingToBust} to Jebol</span>
                  </span>
                )}

                {!isFinished ? (
                  <span className="pill pill-primary">
                    <Plus size={12} aria-hidden="true" />
                    <span>Add</span>
                  </span>
                ) : item.lastDelta !== null ? (
                  <span className="pill tabular-nums">Last +{item.lastDelta}</span>
                ) : null}
              </div>
            </>
          );

          if (!isFinished) {
            return (
              <button
                key={item.participant.id}
                type="button"
                className={cardClass}
                aria-label={`Add score for ${item.participant.name}, current score ${item.total} of ${session.rules.targetScore}`}
                onClick={() => {
                  flushSync(() => {
                    setSelectedParticipant(item.participant);
                  });
                  quickScoreRef.current?.openAndFocus();
                }}
              >
                {cardBody}
              </button>
            );
          }

          return (
            <article key={item.participant.id} className={cardClass}>
              {cardBody}
            </article>
          );
        })}
      </section>

      <ScoreLogTable
        mode={session.mode}
        participants={session.participants}
        entries={session.entries}
        onRequestDeleteEntry={(entry) => setEntryPendingDelete(entry)}
      />

      <div className="bottom-bar" role="region" aria-label="Match actions">
        <div className="bottom-bar-inner">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={session.entries.length === 0}
            onClick={onUndoLastEntry}
          >
            <Undo2 size={18} aria-hidden="true" />
            <span>Undo Last</span>
          </button>

          {isFinished ? (
            <button
              type="button"
              className="btn btn-primary bottom-bar-primary"
              onClick={onNextMatch}
            >
              <RefreshCw size={18} aria-hidden="true" />
              <span>Next Match</span>
            </button>
          ) : (
            <div className="bottom-bar-hint">
              Tap any player card to add score
            </div>
          )}
        </div>
      </div>

      <QuickScoreModal
        open={selectedParticipant !== null}
        participant={selectedParticipant}
        currentTotal={selectedStanding?.total ?? 0}
        rules={session.rules}
        imperativeRef={quickScoreRef}
        onClose={() => setSelectedParticipant(null)}
        onSaveScore={onAddScore}
      />

      <ConfirmDialog
        open={entryPendingDelete !== null}
        title={
          entryPendingDelete
            ? `Delete entry #${entryPendingDelete.entryNumber}?`
            : 'Delete Score Entry?'
        }
        description="Removing this entry will recalculate all subsequent scores and totals."
        cancelLabel="Keep Entry"
        confirmLabel="Delete Entry"
        onCancel={() => setEntryPendingDelete(null)}
        onConfirm={() => {
          if (entryPendingDelete) {
            onDeleteEntry(entryPendingDelete.id);
          }
          setEntryPendingDelete(null);
        }}
      />
    </>
  );
}
