import { AlertTriangle } from 'lucide-react';
import { ModalDialog } from './ModalDialog.tsx';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <ModalDialog
      open={open}
      title={title}
      lightDismiss={false}
      onClose={() => onCancel()}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            autoFocus
            onClick={onCancel}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-3)' }}>
        <AlertTriangle
          size={22}
          aria-hidden="true"
          style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: '0.125rem' }}
        />
        <p style={{ margin: 0 }}>{description}</p>
      </div>
    </ModalDialog>
  );
}
