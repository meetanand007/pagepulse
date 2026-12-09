import { BarChart3, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { EmptyState } from '../ui/StateViews';

export function ChartCard({
  title,
  subtitle,
  isEmpty,
  emptyMessage = 'No data for selected period',
  chart,
  table,
}: {
  title: string;
  subtitle?: string;
  isEmpty: boolean;
  emptyMessage?: string;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  return (
    <section
      aria-label={title}
      className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-sm"
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
        </div>
        {!isEmpty ? (
          <div
            role="group"
            aria-label={`View mode for ${title}`}
            className="inline-flex shrink-0 rounded-lg border border-line bg-canvas p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              aria-pressed={viewMode === 'chart'}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                viewMode === 'chart' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Chart
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                viewMode === 'table' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Table
            </button>
          </div>
        ) : null}
      </div>

      {isEmpty ? (
        <EmptyState title={emptyMessage} />
      ) : viewMode === 'chart' ? (
        <div className="w-full min-w-0">{chart}</div>
      ) : (
        <div className="overflow-x-auto">{table}</div>
      )}
    </section>
  );
}
