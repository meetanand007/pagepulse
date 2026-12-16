import { AlertCircle, Clock } from 'lucide-react';
import { getPresetDateRange, type DatePreset } from '../../lib/date';

const PRESETS: Array<{ id: Exclude<DatePreset, 'custom'>; label: string }> = [
  { id: '7d', label: 'Last 7d' },
  { id: '30d', label: 'Last 30d' },
  { id: '90d', label: 'Last 90d' },
  { id: 'month', label: 'Current Month' },
];

export function DateRangePicker({
  preset,
  from,
  to,
  disabled = false,
  onChange,
}: {
  preset: DatePreset;
  from: string;
  to: string;
  disabled?: boolean;
  onChange: (next: { preset: DatePreset; from: string; to: string }) => void;
}) {
  const isInvalidRange = Boolean(from && to && from > to);

  return (
    <div className="pp-card p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5" role="group" aria-label="Date presets">
          {PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                aria-pressed={active}
                onClick={() => {
                  const range = getPresetDateRange(item.id);
                  onChange({ preset: item.id, ...range });
                }}
                className={`pp-btn min-h-[34px] px-3 py-1.5 text-xs ${
                  active
                    ? 'bg-accent text-accent-contrast font-semibold'
                    : 'border border-line bg-surface-muted text-muted hover:bg-surface-hover hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-xs">
          <label className="flex items-center gap-1.5 text-muted">
            <span className="font-medium">From</span>
            <input
              type="date"
              value={from}
              disabled={disabled}
              aria-invalid={isInvalidRange}
              onChange={(e) => onChange({ preset: 'custom', from: e.target.value, to })}
              className={`pp-input w-auto px-2.5 py-1 text-xs tabular-nums ${
                isInvalidRange ? 'border-danger' : ''
              }`}
            />
          </label>
          <label className="flex items-center gap-1.5 text-muted">
            <span className="font-medium">To</span>
            <input
              type="date"
              value={to}
              disabled={disabled}
              aria-invalid={isInvalidRange}
              onChange={(e) => onChange({ preset: 'custom', from, to: e.target.value })}
              className={`pp-input w-auto px-2.5 py-1 text-xs tabular-nums ${
                isInvalidRange ? 'border-danger' : ''
              }`}
            />
          </label>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-muted sm:ml-auto">
          <Clock className="h-3 w-3" aria-hidden="true" />
          Asia/Kolkata (+05:30)
        </span>
      </div>

      {isInvalidRange ? (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          From date must be earlier than or equal to To date.
        </p>
      ) : null}
    </div>
  );
}
