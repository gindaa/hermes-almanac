import { Monitor, Moon, RotateCcw, Sun, Clock, Eraser } from 'lucide-react';
import { ModalDialog } from './ModalDialog.tsx';
import {
  getResolvedSystemTheme,
  type ThemePreference,
} from '../core/theme/themeController.ts';
import { formatRemainingTtl } from '../core/storage/ephemeralStorage.ts';
import type { GaplekRules } from '../games/gaplek/domain/types.ts';

export interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  themePreference: ThemePreference;
  onChangeTheme: (pref: ThemePreference) => void;
  hasActiveSession: boolean;
  rules: GaplekRules | null;
  currentMatchNumber: number;
  completedMatchCount: number;
  hasCurrentEntries: boolean;
  remainingTtlMs: number | null;
  onClearCurrentMatchPoints: () => void;
  onRequestResetMatch: () => void;
}

export function SettingsModal({
  open,
  onClose,
  themePreference,
  onChangeTheme,
  hasActiveSession,
  rules,
  currentMatchNumber,
  completedMatchCount,
  hasCurrentEntries,
  remainingTtlMs,
  onClearCurrentMatchPoints,
  onRequestResetMatch,
}: SettingsModalProps) {
  const systemResolved = getResolvedSystemTheme();

  return (
    <ModalDialog
      open={open}
      title="Settings & Match Info"
      lightDismiss={true}
      onClose={() => onClose()}
      footer={
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Done
        </button>
      }
    >
      <section className="setup-section" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="field-label" style={{ margin: 0 }}>
          Appearance
        </h2>
        <div className="theme-options-grid" role="group" aria-label="Color theme">
          <button
            type="button"
            className="chip-btn"
            aria-pressed={themePreference === 'system'}
            onClick={() => onChangeTheme('system')}
          >
            <Monitor size={16} aria-hidden="true" />
            <span>System ({systemResolved === 'dark' ? 'Dark' : 'Light'})</span>
          </button>
          <button
            type="button"
            className="chip-btn"
            aria-pressed={themePreference === 'light'}
            onClick={() => onChangeTheme('light')}
          >
            <Sun size={16} aria-hidden="true" />
            <span>Light</span>
          </button>
          <button
            type="button"
            className="chip-btn"
            aria-pressed={themePreference === 'dark'}
            onClick={() => onChangeTheme('dark')}
          >
            <Moon size={16} aria-hidden="true" />
            <span>Dark</span>
          </button>
        </div>
      </section>

      {hasActiveSession && rules ? (
        <>
          <section className="setup-section" aria-labelledby="rules-summary-heading">
            <h2 id="rules-summary-heading" className="field-label" style={{ margin: 0 }}>
              Active Gaplek Series
            </h2>
            <ul className="rules-summary-list">
              <li>
                Current: Match #{currentMatchNumber} ({completedMatchCount} completed)
              </li>
              <li>Jebol Target Limit: {rules.targetScore} pts (lowest score wins)</li>
              <li>Balak (Double): {rules.balakMultiplier}× remaining pips</li>
              <li>Double-Blank (0-0): {rules.doubleBlankMultiplier}× remaining pips</li>
            </ul>
          </section>

          <section className="setup-section" aria-labelledby="storage-heading">
            <h2 id="storage-heading" className="field-label" style={{ margin: 0 }}>
              Temporary Save
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Clock size={16} aria-hidden="true" style={{ color: 'var(--color-primary)' }} />
              <span className="field-hint" style={{ fontSize: 'var(--text-sm)' }}>
                Saved only in this browser · {formatRemainingTtl(remainingTtlMs)} (auto-clears after 24h inactivity)
              </span>
            </div>
          </section>

          <section className="setup-section">
            {completedMatchCount > 0 && hasCurrentEntries ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClearCurrentMatchPoints}
              >
                <Eraser size={16} aria-hidden="true" />
                <span>Clear Match #{currentMatchNumber} Points</span>
              </button>
            ) : null}

            <button
              type="button"
              className="btn btn-danger"
              onClick={onRequestResetMatch}
            >
              <RotateCcw size={16} aria-hidden="true" />
              <span>Reset Match</span>
            </button>
          </section>
        </>
      ) : null}
    </ModalDialog>
  );
}
