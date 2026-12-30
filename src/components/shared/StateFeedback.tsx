import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function LoadingState({
  message = 'Memuat data...',
  className,
}: {
  message?: string;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'p-gutter-lg flex items-center justify-center gap-3 text-on-surface-variant',
        className,
      )}
    >
      <Loader2
        className="w-5 h-5 animate-spin text-primary"
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <span className="font-body text-body-md">{message}</span>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'p-gutter-xl flex flex-col items-center text-center gap-gutter-sm',
        className,
      )}
    >
      <span className="w-12 h-12 rounded-2xl glass-subtle flex items-center justify-center text-primary">
        <Inbox className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h3 className="font-title text-title-md text-on-surface">{title}</h3>
      <p className="font-body text-body-md text-on-surface-variant max-w-md">{description}</p>
      {action && <div className="pt-gutter-sm">{action}</div>}
    </Card>
  );
}

export function ErrorState({
  title = 'Terjadi Kesalahan',
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'bg-coral-container/90 backdrop-blur-md text-on-coral-container border border-coral/35 rounded-2xl p-gutter-md flex items-start gap-3 shadow-sm',
        className,
      )}
    >
      <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
      <div className="flex-1 flex flex-col gap-1">
        <p className="font-label text-label-lg">{title}</p>
        <p className="font-body text-body-md">{message}</p>
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
}

export function SuccessBanner({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      className={cn(
        'bg-mint-container/90 backdrop-blur-md text-on-mint-container border border-mint/40 rounded-2xl px-gutter-md py-3 flex items-center gap-2.5 shadow-sm',
        className,
      )}
    >
      <CheckCircle2 className="w-4 h-4 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
      <p className="font-label text-label-sm">{message}</p>
    </div>
  );
}
