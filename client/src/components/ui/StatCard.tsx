import type { LucideIcon } from 'lucide-react';

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  accent = 'default',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  accent?: 'default' | 'brand' | 'teal' | 'danger' | 'success';
}) {
  const iconColors: Record<typeof accent, string> = {
    default: 'bg-slate-100 text-ink',
    brand: 'bg-brand-soft text-brand',
    teal: 'bg-teal-soft text-teal',
    danger: 'bg-danger-soft text-danger',
    success: 'bg-success-soft text-success',
  };

  const valueColors: Record<typeof accent, string> = {
    default: 'text-ink',
    brand: 'text-ink',
    teal: 'text-ink',
    danger: 'text-danger',
    success: 'text-success',
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
          <p className={`mt-2 text-2xl font-bold tabular-nums font-heading ${valueColors[accent]}`}>
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        </div>
        <div className={`rounded-lg p-2.5 ${iconColors[accent]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
