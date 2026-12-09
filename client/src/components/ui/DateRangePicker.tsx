import { Clock } from 'lucide-react';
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
  onChange,
}: {
  preset: DatePreset;
  from: string;
  to: string;
  onChange: (next: { preset: DatePreset; from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-2.5">
      <div className="flex flex-wrap items-center gap-1">
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                const range = getPresetDateRange(item.id);
                onChange({ preset: item.id, ...range });
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-brand text-white'
                  : 'bg-slate-100 text-muted hover:bg-slate-200 hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="flex items-center gap-1.5 text-muted">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => onChange({ preset: 'custom', from: e.target.value, to })}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </label>
        <label className="flex items-center gap-1.5 text-muted">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => onChange({ preset: 'custom', from, to: e.target.value })}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </label>
      </div>

      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-muted">
        <Clock className="h-3 w-3" aria-hidden="true" />
        Asia/Kolkata (+05:30)
      </span>
    </div>
  );
}
