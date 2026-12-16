import type { LucideIcon } from 'lucide-react';
import { useCountUp, useInViewOnce } from '../../hooks/useMotion';

export type StatAccent = 'default' | 'brand' | 'teal' | 'danger' | 'success';

const ICON_TONE_CLASSES: Record<StatAccent, string> = {
  default: 'bg-surface-muted text-ink border border-line',
  brand: 'bg-accent text-accent-contrast border border-transparent',
  teal: 'bg-success-soft text-success border border-success-border',
  danger: 'bg-danger-soft text-danger border border-danger-border',
  success: 'bg-success-soft text-success border border-success-border',
};

const VALUE_TONE_CLASSES: Record<StatAccent, string> = {
  default: 'text-ink',
  brand: 'text-ink',
  teal: 'text-ink',
  danger: 'text-danger',
  success: 'text-success',
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = 'default',
  numericValue,
  decimals = 0,
  suffix = '',
  countUp = true,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: StatAccent;
  numericValue?: number;
  decimals?: number;
  suffix?: string;
  countUp?: boolean;
}) {
  const [cardRef, inView] = useInViewOnce<HTMLDivElement>();
  const targetNum = typeof value === 'number' ? value : numericValue;
  const shouldCount = countUp && typeof targetNum === 'number' && Number.isFinite(targetNum);
  const animated = useCountUp(targetNum ?? 0, {
    decimals,
    enabled: inView && shouldCount,
  });

  const formattedValue = shouldCount
    ? `${new Intl.NumberFormat(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(animated)}${suffix}`
    : value;

  return (
    <div
      ref={cardRef}
      className="pp-card p-5 transition-colors duration-150 hover:border-muted/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="pp-label leading-snug">{label}</p>
          <p className={`pp-kpi tabular-nums mt-2.5 ${VALUE_TONE_CLASSES[accent]}`}>{formattedValue}</p>
          {hint ? <p className="pp-supporting mt-1.5 text-xs">{hint}</p> : null}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${ICON_TONE_CLASSES[accent]}`}>
          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
