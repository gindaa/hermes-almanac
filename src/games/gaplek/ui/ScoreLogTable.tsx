import type { CSSProperties } from 'react';
import { Trash2 } from 'lucide-react';
import { formatFinishLabel } from '../domain/scoring.ts';
import type {
  GaplekMode,
  GaplekParticipant,
  GaplekScoreEntry,
} from '../domain/types.ts';

export interface ScoreLogTableProps {
  mode: GaplekMode;
  participants: GaplekParticipant[];
  entries: GaplekScoreEntry[];
  onRequestDeleteEntry: (entry: GaplekScoreEntry) => void;
}

export function ScoreLogTable({
  mode,
  participants,
  entries,
  onRequestDeleteEntry,
}: ScoreLogTableProps) {
  if (entries.length === 0) {
    return (
      <section className="card history-card" aria-labelledby="score-log-heading">
        <h2 id="score-log-heading" className="section-heading">
          Score Log
        </h2>
        <div className="empty-state">
          No scores yet — tap any player card above to add their score.
        </div>
      </section>
    );
  }

  const nameById = new Map(participants.map((p) => [p.id, p.name]));
  const participantColumnLabel = mode === 'partners' ? 'Team' : 'Player';

  const labelVars: Record<string, string> = {
    '--label-2': `"${participantColumnLabel}"`,
    '--label-3': '"Finish"',
    '--label-4': '"Points"',
    '--label-actions': '"Actions"',
  };

  const orderedEntries = [...entries].reverse();

  return (
    <section className="card history-card" aria-labelledby="score-log-heading">
      <h2 id="score-log-heading" className="section-heading">
        Score Log ({entries.length})
      </h2>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="score-log-caption"
        className="table-wrapper"
      >
        <table className="history-table" style={labelVars as CSSProperties}>
          <caption id="score-log-caption">
            Points added per tap and cumulative score (newest first)
          </caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">{participantColumnLabel}</th>
              <th scope="col">Finish</th>
              <th scope="col">Points</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {orderedEntries.map((entry) => {
              const name = nameById.get(entry.participantId) ?? 'Unknown';
              return (
                <tr key={entry.id}>
                  <th scope="row" className="tabular-nums">
                    #{entry.entryNumber}
                  </th>
                  <td>
                    <strong>{name}</strong>
                  </td>
                  <td>
                    <span className="pill">
                      {formatFinishLabel(entry.finishType, entry.multiplier)}
                    </span>
                  </td>
                  <td className="tabular-nums">
                    {entry.multiplier > 1 ? (
                      <span className="cell-total" style={{ marginInlineStart: 0, marginInlineEnd: 'var(--space-1)' }}>
                        {entry.rawPips} × {entry.multiplier} =
                      </span>
                    ) : null}
                    <span className="cell-delta">+{entry.pointsAdded}</span>
                    <span className="cell-total">(→ {entry.totalAfter})</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label={`Delete entry #${entry.entryNumber}`}
                      onClick={() => onRequestDeleteEntry(entry)}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
