import { useId, useState, type FormEvent } from 'react';
import { ArrowLeft, Play, SlidersHorizontal, Users, User } from 'lucide-react';
import {
  DEFAULT_GAPLEK_RULES,
  MAX_MULTIPLIER,
  MAX_TARGET_SCORE,
  MIN_MULTIPLIER,
  MIN_TARGET_SCORE,
} from '../domain/scoring.ts';
import type { CreateGaplekSessionParams, GaplekMode } from '../domain/types.ts';

export interface MatchSetupProps {
  onStartMatch: (params: CreateGaplekSessionParams) => void;
  onBackToGames?: () => void;
}

const TARGET_PRESETS = [100, 150, 200] as const;
const BALAK_PRESETS = [2, 3] as const;
const DOUBLE_BLANK_PRESETS = [2, 3, 5] as const;

export function MatchSetup({ onStartMatch, onBackToGames }: MatchSetupProps) {
  const formId = useId();
  const [mode, setMode] = useState<GaplekMode>('individual');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [individualNames, setIndividualNames] = useState<string[]>([
    'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);
  const [teamNames, setTeamNames] = useState<[string, string]>(['Team A', 'Team B']);
  const [partnerMembers, setPartnerMembers] = useState<
    [[string, string], [string, string]]
  >([
    ['', ''],
    ['', ''],
  ]);

  const [targetPreset, setTargetPreset] = useState<'preset' | 'custom'>('preset');
  const [targetScore, setTargetScore] = useState<number>(
    DEFAULT_GAPLEK_RULES.targetScore,
  );
  const [targetInput, setTargetInput] = useState<string>(
    String(DEFAULT_GAPLEK_RULES.targetScore),
  );
  const [targetTouched, setTargetTouched] = useState(false);

  const [balakMultiplier, setBalakMultiplier] = useState<number>(
    DEFAULT_GAPLEK_RULES.balakMultiplier,
  );
  const [doubleBlankMultiplier, setDoubleBlankMultiplier] = useState<number>(
    DEFAULT_GAPLEK_RULES.doubleBlankMultiplier,
  );

  const parsedTarget = Number(targetInput);
  const targetValid =
    targetInput.trim() !== '' &&
    Number.isInteger(parsedTarget) &&
    parsedTarget >= MIN_TARGET_SCORE &&
    parsedTarget <= MAX_TARGET_SCORE;

  const effectiveTarget = targetPreset === 'preset' ? targetScore : parsedTarget;
  const showTargetError = targetPreset === 'custom' && targetTouched && !targetValid;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (targetPreset === 'custom' && !targetValid) {
      setTargetTouched(true);
      return;
    }

    const participants =
      mode === 'individual'
        ? individualNames.slice(0, playerCount).map((name) => ({ name }))
        : [
            { name: teamNames[0], members: partnerMembers[0] },
            { name: teamNames[1], members: partnerMembers[1] },
          ];

    onStartMatch({
      mode,
      rules: {
        targetScore: effectiveTarget,
        balakMultiplier,
        doubleBlankMultiplier,
      },
      participants,
    });
  };

  return (
    <form className="card card-stack" onSubmit={handleSubmit} noValidate>
      <div>
        {onBackToGames ? (
          <div style={{ marginBlockEnd: 'var(--space-2)' }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ paddingInlineStart: 'var(--space-1)' }}
              onClick={onBackToGames}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>All Games</span>
            </button>
          </div>
        ) : null}
        <h2 className="section-heading">New Gaplek Match</h2>
        <p className="field-hint" style={{ margin: 'var(--space-1) 0 0' }}>
          Losers add remaining pips each round. First to hit the Jebol limit loses — lowest score wins.
        </p>
      </div>

      <div className="setup-section">
        <span className="field-label">Mode</span>
        <div className="segmented-row" role="group" aria-label="Game mode">
          <button
            type="button"
            className="chip-btn"
            aria-pressed={mode === 'individual'}
            onClick={() => setMode('individual')}
          >
            <User size={16} aria-hidden="true" />
            <span>Individual (2–4)</span>
          </button>
          <button
            type="button"
            className="chip-btn"
            aria-pressed={mode === 'partners'}
            onClick={() => setMode('partners')}
          >
            <Users size={16} aria-hidden="true" />
            <span>2v2 Partners</span>
          </button>
        </div>
      </div>

      {mode === 'individual' ? (
        <div className="setup-section">
          <span className="field-label">Players</span>
          <div className="segmented-row" role="group" aria-label="Number of players">
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                className="chip-btn"
                aria-pressed={playerCount === count}
                onClick={() => setPlayerCount(count)}
              >
                {count} Players
              </button>
            ))}
          </div>
          <div className="participants-grid" style={{ marginTop: 'var(--space-2)' }}>
            {Array.from({ length: playerCount }).map((_, index) => {
              const inputId = `${formId}-player-${index}`;
              return (
                <div key={inputId} className="setup-section">
                  <label htmlFor={inputId} className="field-label">
                    Player {index + 1}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    maxLength={24}
                    value={individualNames[index]}
                    placeholder={`Player ${index + 1}`}
                    onChange={(e) => {
                      const next = [...individualNames];
                      next[index] = e.target.value;
                      setIndividualNames(next);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="setup-section">
          <span className="field-label">Teams (2v2 Partners)</span>
          <div className="participants-grid">
            {[0, 1].map((teamIdx) => {
              const teamId = `${formId}-team-${teamIdx}`;
              const p1Id = `${formId}-team-${teamIdx}-p1`;
              const p2Id = `${formId}-team-${teamIdx}-p2`;
              const defaultLabel = teamIdx === 0 ? 'Team A' : 'Team B';
              return (
                <div key={teamId} className="team-setup-box">
                  <div className="setup-section">
                    <label htmlFor={teamId} className="field-label">
                      {defaultLabel} Name
                    </label>
                    <input
                      id={teamId}
                      type="text"
                      maxLength={24}
                      value={teamNames[teamIdx]}
                      placeholder={defaultLabel}
                      onChange={(e) => {
                        const next: [string, string] = [...teamNames] as [string, string];
                        next[teamIdx] = e.target.value;
                        setTeamNames(next);
                      }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
                    <div className="setup-section">
                      <label htmlFor={p1Id} className="field-hint">
                        Partner 1 (optional)
                      </label>
                      <input
                        id={p1Id}
                        type="text"
                        maxLength={18}
                        value={partnerMembers[teamIdx][0]}
                        placeholder="Partner 1"
                        onChange={(e) => {
                          const next: [[string, string], [string, string]] = [
                            [...partnerMembers[0]] as [string, string],
                            [...partnerMembers[1]] as [string, string],
                          ];
                          next[teamIdx][0] = e.target.value;
                          setPartnerMembers(next);
                        }}
                      />
                    </div>
                    <div className="setup-section">
                      <label htmlFor={p2Id} className="field-hint">
                        Partner 2 (optional)
                      </label>
                      <input
                        id={p2Id}
                        type="text"
                        maxLength={18}
                        value={partnerMembers[teamIdx][1]}
                        placeholder="Partner 2"
                        onChange={(e) => {
                          const next: [[string, string], [string, string]] = [
                            [...partnerMembers[0]] as [string, string],
                            [...partnerMembers[1]] as [string, string],
                          ];
                          next[teamIdx][1] = e.target.value;
                          setPartnerMembers(next);
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="setup-section">
        <span className="field-label">Jebol Target Limit</span>
        <div className="segmented-row" role="group" aria-label="Target limit presets">
          {TARGET_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chip-btn"
              aria-pressed={targetPreset === 'preset' && targetScore === preset}
              onClick={() => {
                setTargetPreset('preset');
                setTargetScore(preset);
                setTargetInput(String(preset));
                setTargetTouched(false);
              }}
            >
              {preset} pts
            </button>
          ))}
          <button
            type="button"
            className="chip-btn"
            aria-pressed={targetPreset === 'custom'}
            onClick={() => setTargetPreset('custom')}
          >
            Custom
          </button>
        </div>

        {targetPreset === 'custom' ? (
          <div className="setup-section" style={{ maxInlineSize: '14rem', marginTop: 'var(--space-2)' }}>
            <label htmlFor={`${formId}-custom-target`} className="field-hint">
              Enter limit ({MIN_TARGET_SCORE}–{MAX_TARGET_SCORE})
            </label>
            <input
              id={`${formId}-custom-target`}
              type="number"
              inputMode="numeric"
              min={MIN_TARGET_SCORE}
              max={MAX_TARGET_SCORE}
              step={1}
              required
              value={targetInput}
              aria-invalid={showTargetError ? 'true' : 'false'}
              aria-describedby={showTargetError ? `${formId}-target-error` : undefined}
              className={showTargetError ? 'user-invalid-fallback' : undefined}
              onBlur={() => setTargetTouched(true)}
              onChange={(e) => setTargetInput(e.target.value)}
            />
            <div id={`${formId}-target-error`} className="error-msg">
              <span role="img" aria-label="Error">⚠</span> Enter a whole number between {MIN_TARGET_SCORE} and {MAX_TARGET_SCORE}.
            </div>
          </div>
        ) : null}
      </div>

      <details className="house-rules-details">
        <summary>
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>
            House Rules (Balak {balakMultiplier}× · 0-0 {doubleBlankMultiplier}×)
          </span>
        </summary>
        <div className="house-rules-body">
          <div className="setup-section">
            <span className="field-label">Balak (Double) Multiplier</span>
            <div className="segmented-row" role="group" aria-label="Balak multiplier">
              {BALAK_PRESETS.map((mult) => (
                <button
                  key={mult}
                  type="button"
                  className="chip-btn"
                  aria-pressed={balakMultiplier === mult}
                  onClick={() => setBalakMultiplier(mult)}
                >
                  {mult}×
                </button>
              ))}
              <label className="visually-hidden" htmlFor={`${formId}-balak-custom`}>
                Custom Balak multiplier
              </label>
              <input
                id={`${formId}-balak-custom`}
                type="number"
                inputMode="numeric"
                min={MIN_MULTIPLIER}
                max={MAX_MULTIPLIER}
                step={1}
                aria-invalid="false"
                value={balakMultiplier}
                style={{ inlineSize: '4.5rem', textAlign: 'center' }}
                onChange={(e) => {
                  const val = Math.trunc(Number(e.target.value));
                  if (Number.isFinite(val) && val >= MIN_MULTIPLIER && val <= MAX_MULTIPLIER) {
                    setBalakMultiplier(val);
                  }
                }}
              />
            </div>
          </div>

          <div className="setup-section">
            <span className="field-label">Balak 0-0 Multiplier</span>
            <div className="segmented-row" role="group" aria-label="Double-blank multiplier">
              {DOUBLE_BLANK_PRESETS.map((mult) => (
                <button
                  key={mult}
                  type="button"
                  className="chip-btn"
                  aria-pressed={doubleBlankMultiplier === mult}
                  onClick={() => setDoubleBlankMultiplier(mult)}
                >
                  {mult}×
                </button>
              ))}
              <label className="visually-hidden" htmlFor={`${formId}-blank-custom`}>
                Custom 0-0 multiplier
              </label>
              <input
                id={`${formId}-blank-custom`}
                type="number"
                inputMode="numeric"
                min={MIN_MULTIPLIER}
                max={MAX_MULTIPLIER}
                step={1}
                aria-invalid="false"
                value={doubleBlankMultiplier}
                style={{ inlineSize: '4.5rem', textAlign: 'center' }}
                onChange={(e) => {
                  const val = Math.trunc(Number(e.target.value));
                  if (Number.isFinite(val) && val >= MIN_MULTIPLIER && val <= MAX_MULTIPLIER) {
                    setDoubleBlankMultiplier(val);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </details>

      <button type="submit" className="btn btn-primary" style={{ inlineSize: '100%' }}>
        <Play size={18} aria-hidden="true" />
        <span>Start Gaplek Match</span>
      </button>
    </form>
  );
}
