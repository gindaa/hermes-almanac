import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { X } from 'lucide-react';

export interface ModalDialogHandle {
  showModalSync: () => void;
}

export interface ModalDialogProps {
  open: boolean;
  title: string;
  onClose: (returnValue: string) => void;
  lightDismiss?: boolean;
  imperativeRef?: RefObject<ModalDialogHandle | null>;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Accessible native <dialog> modal following modern-web-guidance:
 * - No redundant role="dialog" or aria-modal="true"
 * - Uses showModal() / close() + reset returnValue on close
 * - Uses closedby="any" | "closerequest" plus pointerdown/pointerup fallback
 */
export function ModalDialog({
  open,
  title,
  onClose,
  lightDismiss = false,
  imperativeRef,
  children,
  footer,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useImperativeHandle(
    imperativeRef,
    () => ({
      showModalSync() {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) {
          dialog.showModal();
        }
      },
    }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const value = dialog.returnValue;
      dialog.returnValue = '';
      onCloseRef.current(value);
    };

    dialog.addEventListener('close', handleClose);
    return () => {
      dialog.removeEventListener('close', handleClose);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !lightDismiss) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    const isOutside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    let pressedOutside = false;
    const handlePointerDown = (event: PointerEvent) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event: PointerEvent) => {
      if (pressedOutside && isOutside(event) && dialog.open) {
        dialog.close('dismiss');
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [lightDismiss]);

  const closedByProps = {
    closedby: lightDismiss ? 'any' : 'closerequest',
  } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...closedByProps}
    >
      <div className="modal-header">
        <h1 id={titleId} className="modal-title">
          {title}
        </h1>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label={`Close ${title}`}
          onClick={() => dialogRef.current?.close('cancel')}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <div className="modal-body">{children}</div>
      {footer ? <div className="modal-footer">{footer}</div> : null}
    </dialog>
  );
}
