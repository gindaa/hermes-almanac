import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from 'react';
import { AlertTriangle, Check, Sparkles } from 'lucide-react';
import { ModalDialog, type ModalDialogHandle } from '../../../components/ModalDialog.tsx';
import {
  MAX_DOMINO_PIPS,
  MIN_DOMINO_PIPS,
  getMultiplierForFinish,
} from '../domain/scoring.ts';
import type {
  FinishType,
  GaplekParticipant,
  GaplekRules,
  ScoreDraftInput,
} from '../domain/types.ts';

export interface QuickScoreModalHandle {
  openAndFocus: () => void;
}

export interface QuickScoreModalProps {
  open: boolean;
  participant: GaplekParticipant | null;
  currentTotal: number;
  rules: GaplekRules;
  imperativeRef?: RefObject<QuickScoreModalHandle | null>;
  onClose: () => void;
  onSaveScore: (draft: ScoreDraftInput) => void;
}

const QUICK_ADD_CHIPS = [1, 5, 10, 20] as const;

export function QuickScoreModal({
  open,
  participant,
  currentTotal,
  rules,
  imperativeRef,
  onClose,
  onSaveScore,
}: QuickScoreModalProps) {
  const formId = useId();
  const modalRef = useRef<ModalDialogHandle>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [finishType, setFinishType] = useState<FinishType>('normal');
  const [rawInput, setRawInput] = useState<string>('');
  const [touched, setTouched] = useState(false);

  const focusAndSelectInput = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    input.focus({ preventScroll: true });
    try {
      input.select();
    } catch {
      // Ignore selection errors on browsers that disallow select() on numeric inputs
    }
  }, []);

  useImperativeHandle(
    imperativeRef,
    () => ({
      openAndFocus() {
        modalRef.current?.showModalSync();
        focusAndSelectInput();
      },
    }),
    [focusAndSelectInput],
  );

  useEffect(() => {
    if (!open) return;
    setFinishType('normal');
    setRawInput('');
    setTouched(false);
    focusAndSelectInput();
  }, [open, participant?.id, focusAndSelectInput]);

  if (!participant) return null;

  const multiplier = getMultiplierForFinish(finishType, rules);
  const parsedPips = rawInput.trim() === '' ? NaN : Number(rawInput);
  const isValid =
    Number.isFinite(parsedPips) &&
    Number.isInteger(parsedPips) &&
    parsedPips >= MIN_DOMINO_PIPS &&
    parsedPips <= MAX_DOMINO_PIPS;

  const pointsAdded = isValid ? parsedPips * multiplier : 0;
  const totalAfter = currentTotal + pointsAdded;
  const wouldBust = isValid && totalAfter >= rules.targetScore;
  const remaining = Math.max(0, rules.targetScore - currentTotal);

  const showError = touched && !isValid;

  const adjustPips = (delta: number) => {
    const current = rawInput.trim() === '' ? 0 : Number(rawInput);
    const safeBase = Number.isFinite(current) ? Math.max(0, Math.trunc(current)) : 0;
    const next = Math.min(MAX_DOMINO_PIPS, Math.max(MIN_DOMINO_PIPS, safeBase + delta));
    setRawInput(String(next));
    setTouched(true);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) {
      setTouched(true);
      focusAndSelectInput();
      return;
    }
    onSaveScore({
      participantId: participant.id,
      finishType,
      rawPips: parsedPips,
    });
    onClose();
  };

  const finishOptions: Array<{ id: FinishType; label: string; sub: string }> = [
    { id: 'normal', label: 'Normal', sub: '1×' },
    { id: 'balak', label: 'Balak', sub: `${rules.balakMultiplier}×` },
    { id: 'double_blank', label: '0-0', sub: `${rules.doubleBlankMultiplier}×` },
  ];

  const inputId = `${formId}-pips`;
  const errorId = `${formId}-error`;

  return (
    <ModalDialog
      open={open}
      title={`Add Score · ${participant.name}`}
      lightDismiss={true}
      imperativeRef={modalRef}
      onClose={() => onClose()}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form={`${formId}-quick-form`}
            className={`btn ${wouldBust ? 'btn-danger' : 'btn-primary'} tabular-nums`}
            disabled={!isValid}
          >
            <Check size={18} aria-hidden="true" />
            <span>
              {isValid
                ? wouldBust
                  ? `Add +${pointsAdded} → ${totalAfter} · JEBOL!`
                  : `Add +${pointsAdded} → ${totalAfter}`
                : 'Add Score'}
            </span>
          </button>
        </>
      }
    >
      <form
        id={`${formId}-quick-form`}
        className="card-stack"
        style={{ gap: 'var(--space-4)' }}
        onSubmit={handleSubmit}
        noValidate
      >
        <div className={`quick-score-hero${wouldBust ? ' quick-score-hero--danger' : ''}`}>
          <div className="pill tabular-nums">
            Current: {currentTotal} / {rules.targetScore} ({remaining} to Jebol)
          </div>

          <label htmlFor={inputId} className="quick-score-label">
            Remaining Pips ({MIN_DOMINO_PIPS}–{MAX_DOMINO_PIPS})
          </label>

          <input
            ref={inputRef}
            id={inputId}
            type="number"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            min={MIN_DOMINO_PIPS}
            max={MAX_DOMINO_PIPS}
            step={1}
            required
            autoFocus
            placeholder="0"
            value={rawInput}
            aria-invalid={showError ? 'true' : 'false'}
            aria-describedby={showError ? errorId : undefined}
            className={`quick-score-input tabular-nums${showError ? ' user-invalid-fallback' : ''}`}
            onFocus={(e) => {
              try {
                e.currentTarget.select();
              } catch {
                // Ignore selection errors on browsers that disallow select() on numeric inputs
              }
            }}
            onBlur={() => setTouched(true)}
            onChange={(e) => setRawInput(e.target.value)}
          />

          {isValid ? (
            <div
              className={`quick-score-preview tabular-nums ${
                wouldBust ? 'quick-score-preview--danger' : 'quick-score-preview--valid'
              }`}
            >
              {wouldBust ? <AlertTriangle size={14} aria-hidden="true" /> : null}
              <span>
                {multiplier > 1 ? `${parsedPips} × ${multiplier} = ` : ''}+
                {pointsAdded} → Total {totalAfter} / {rules.targetScore}
                {wouldBust ? ' · JEBOL!' : ''}
              </span>
            </div>
          ) : showError ? (
            <div id={errorId} className="error-msg is-visible" style={{ margin: 0 }}>
              <span role="img" aria-label="Error">
                ⚠
              </span>{' '}
              Enter a whole number between {MIN_DOMINO_PIPS} and {MAX_DOMINO_PIPS}.
            </div>
          ) : (
            <div className="field-hint">Enter pips or tap a quick button</div>
          )}
        </div>

        <div className="quick-chips-grid">
          {QUICK_ADD_CHIPS.map((delta) => (
            <button
              key={delta}
              type="button"
              className="quick-chip"
              aria-label={`Add ${delta} pips`}
              onClick={() => adjustPips(delta)}
            >
              +{delta}
            </button>
          ))}
          <button
            type="button"
            className="quick-chip"
            aria-label="Clear pips"
            onClick={() => {
              setRawInput('');
              setTouched(false);
              focusAndSelectInput();
            }}
          >
            Clear
          </button>
        </div>

        <div className="setup-section">
          <span className="field-label">Multiplier</span>
          <div className="multiplier-grid" role="group" aria-label="Score multiplier">
            {finishOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                className="chip-btn"
                aria-pressed={finishType === option.id}
                onClick={() => {
                  setFinishType(option.id);
                  focusAndSelectInput();
                }}
              >
                {option.id !== 'normal' ? <Sparkles size={14} aria-hidden="true" /> : null}
                <span>
                  {option.label} ({option.sub})
                </span>
              </button>
            ))}
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
