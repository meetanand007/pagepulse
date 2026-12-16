import {
  AlertTriangle,
  CalendarX2,
  CheckCircle2,
  Compass,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const SKELETON_WIDTHS = ['w-2/5', 'w-full', 'w-11/12', 'w-4/5', 'w-3/4', 'w-5/6'];

export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="pp-card space-y-3 p-6"
      role="status"
      aria-label="Loading data"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className={`h-4 animate-pulse motion-reduce:animate-none rounded bg-surface-muted ${
            SKELETON_WIDTHS[i % SKELETON_WIDTHS.length]
          }`}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description,
  action,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="pp-card flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-pill border border-line bg-surface-muted text-muted">
        <CalendarX2 className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="pp-section-title mt-4">{title}</h3>
      {description ? <p className="pp-supporting mt-1.5 max-w-md">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-start justify-between gap-4 rounded-card border border-danger-border bg-danger-soft p-5 sm:flex-row sm:items-center"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-danger">{title}</h3>
          <p className="mt-0.5 text-sm text-ink">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="pp-btn pp-btn-secondary shrink-0 px-3.5 py-1.5 text-xs text-danger"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function SuccessState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-start justify-between gap-4 rounded-card border border-success-border bg-success-soft p-4 sm:flex-row sm:items-center"
      role="status"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-success">{title}</h3>
          {message ? <p className="mt-0.5 text-xs text-ink">{message}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function ForbiddenView({ backTo }: { backTo: string }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="pp-card max-w-md p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill border border-danger-border bg-danger-soft text-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="pp-section-title mt-4">Access Restricted (403)</h2>
        <p className="pp-supporting mt-2">
          You do not have permission to view this page. Contact a library administrator if you need
          elevated access.
        </p>
        <Link to={backTo} className="pp-btn pp-btn-primary mt-6 inline-flex">
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}

export function NotFoundView({
  backTo,
  backLabel = 'Back to Dashboard',
}: {
  backTo: string;
  backLabel?: string;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <div className="pp-card max-w-md p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill border border-line bg-surface-muted text-ink">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="pp-label mt-4">404 · Page Not Found</p>
        <h2 className="pp-page-title mt-1">This page does not exist</h2>
        <p className="pp-supporting mt-2">
          The requested route could not be found or may have moved. Return to your workspace to
          continue.
        </p>
        <Link to={backTo} className="pp-btn pp-btn-primary mt-6 inline-flex">
          {backLabel}
        </Link>
      </div>
    </div>
  );
}
