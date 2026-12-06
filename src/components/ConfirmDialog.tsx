import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-coal/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div className="card-brut relative w-full max-w-md animate-pop bg-mustard p-6 pt-8 text-coal shadow-brut-xl">
        <span className="tape left-1/2 -ml-10 -top-3 -rotate-3 bg-card/90" />

        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          aria-label="Cerrar diálogo"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink bg-card text-ink transition hover:rotate-90"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="label text-coal/70">Ojo con esto</p>
        <h2 id="confirm-dialog-title" className="mt-1 text-3xl font-extrabold leading-none">
          {title}
        </h2>
        <p id="confirm-dialog-desc" className="mt-3 text-sm font-medium leading-relaxed">
          {description}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-card">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} disabled={busy} className="btn btn-tomato">
            {busy ? 'Procesando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
