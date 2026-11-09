import { useEffect, useId, useRef, useState } from 'react';
import { variantValue } from '../design-system/contracts/components.js';
import Button from './Button.jsx';

/**
 * Modal dialog built on the native <dialog> element, which traps focus,
 * cancels on Escape, and returns focus to the opener. The confirm variant
 * asks a yes/no question: the title is the question, and the actions answer
 * it with equal-width No and Yes buttons.
 */
export default function Dialog({
  open,
  variant,
  title,
  children,
  cancelLabel = 'No',
  confirmLabel = 'Yes',
  onCancel,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const bodyId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const variantClass = variantValue('Dialog', variant);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError('');
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (confirmError) {
      setError(
        confirmError.message || 'Something went wrong. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={`card dialog ${variantClass}`}
      aria-labelledby={titleId}
      aria-describedby={children ? bodyId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}>
      <h2 id={titleId}>{title}</h2>
      {children && (
        <div className="dialog-body" id={bodyId}>
          {children}
        </div>
      )}
      <div className="form-error" role="alert">
        {error && <p>{error}</p>}
      </div>
      <div className="dialog-actions">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant="primary" onClick={confirm} disabled={busy}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
