import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'teal';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-muted text-muted border-line',
  success: 'bg-success-soft text-success border-success-border',
  warning: 'bg-warning-soft text-warning border-warning-border',
  danger: 'bg-danger-soft text-danger border-danger-border',
  info: 'bg-accent-soft text-ink border-line',
  teal: 'bg-success-soft text-success border-success-border',
};

function ToneIndicator({ tone }: { tone: BadgeTone }) {
  switch (tone) {
    case 'success':
    case 'teal':
      return (
        <svg viewBox="0 0 8 8" className="h-2 w-2 shrink-0 fill-current" aria-hidden="true">
          <circle cx="4" cy="4" r="3" />
        </svg>
      );
    case 'warning':
      return (
        <svg viewBox="0 0 8 8" className="h-2 w-2 shrink-0 fill-current" aria-hidden="true">
          <polygon points="4,0.7 7.3,7 0.7,7" />
        </svg>
      );
    case 'danger':
      return (
        <svg viewBox="0 0 8 8" className="h-2 w-2 shrink-0 fill-current" aria-hidden="true">
          <rect x="1.2" y="1.2" width="5.6" height="5.6" rx="1" />
        </svg>
      );
    case 'info':
      return (
        <svg viewBox="0 0 8 8" className="h-2 w-2 shrink-0 fill-current" aria-hidden="true">
          <polygon points="4,0.5 7.5,4 4,7.5 0.5,4" />
        </svg>
      );
    case 'neutral':
    default:
      return (
        <svg
          viewBox="0 0 8 8"
          className="h-2 w-2 shrink-0 stroke-current"
          fill="none"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <circle cx="4" cy="4" r="2.5" />
        </svg>
      );
  }
}

export function StatusBadge({
  tone = 'neutral',
  showIndicator = true,
  children,
}: {
  tone?: BadgeTone;
  showIndicator?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone]}`}
    >
      {showIndicator ? <ToneIndicator tone={tone} /> : null}
      <span>{children}</span>
    </span>
  );
}
