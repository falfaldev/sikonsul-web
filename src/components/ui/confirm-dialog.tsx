import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Liquid Glass confirmation dialog modal for destructive or sensitive actions.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-50 bg-on-surface/35 backdrop-blur-md flex items-center justify-center p-gutter-md animate-in fade-in duration-150"
    >
      <div className="glass-surface-strong rounded-2xl max-w-md w-full p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                destructive
                  ? 'bg-coral-container text-on-coral-container'
                  : 'bg-primary-container text-on-primary-container'
              }`}
            >
              <AlertTriangle className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <h2
              id="confirm-dialog-title"
              className="font-headline text-headline-sm text-on-surface"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog"
            onClick={onCancel}
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-white/60"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className="font-body text-body-md text-on-surface-variant">{description}</p>

        <div className="flex justify-end gap-2 pt-2 border-t border-outline">
          <Button type="button" variant="secondary" size="sm" disabled={loading} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'primary'}
            size="sm"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? 'Memproses...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
