import { BarChart3, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../ui/StateViews';

export function ChartCard({
  title,
  subtitle,
  isEmpty,
  isLoading = false,
  error = null,
  onRetry,
  emptyMessage = 'No data for selected period',
  headerExtra,
  chart,
  table,
}: {
  title: string;
  subtitle?: string;
  isEmpty: boolean;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyMessage?: string;
  headerExtra?: ReactNode;
  chart: ReactNode;
  table: ReactNode;
}) {
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');

  const showToggle = !isLoading && !error && !isEmpty;

  return (
    <section aria-label={title} className="pp-card flex min-w-0 flex-col p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="pp-section-title">{title}</h2>
          {subtitle ? <p className="pp-supporting mt-0.5 text-xs">{subtitle}</p> : null}
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {headerExtra}
          {showToggle ? (
            <div
              role="group"
              aria-label={`View mode for ${title}`}
              className="inline-flex shrink-0 rounded-pill border border-line bg-surface-muted p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('chart')}
                aria-pressed={viewMode === 'chart'}
                className={`pp-btn inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'chart'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                Chart
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`pp-btn inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-xs font-medium ${
                  viewMode === 'table'
                    ? 'bg-accent text-accent-contrast shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                Table
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {isLoading ? (
        <LoadingState rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} />
      ) : isEmpty ? (
        <EmptyState title={emptyMessage} />
      ) : viewMode === 'chart' ? (
        <div className="w-full min-w-0">{chart}</div>
      ) : (
        <div className="overflow-x-auto">{table}</div>
      )}
    </section>
  );
}
