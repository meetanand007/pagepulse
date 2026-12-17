import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  BookCopy,
  Clock,
  ClockAlert,
  FileSpreadsheet,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnalyticsCharts } from '../../components/analytics/AnalyticsCharts';
import { DateRangePicker } from '../../components/ui/DateRangePicker';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGet, apiGetPaginated, buildQuery } from '../../lib/api';
import { getPresetDateRange, type DatePreset } from '../../lib/date';
import type { DashboardAnalyticsDto, OverdueReportItem } from '../../types/api';

export function AnalyticsPage() {
  const initialRange = getPresetDateRange('90d');
  const [rangeState, setRangeState] = useState<{
    preset: DatePreset;
    from: string;
    to: string;
  }>({
    preset: '90d',
    ...initialRange,
  });

  const invalidRange = rangeState.from > rangeState.to;

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'dashboard', rangeState.from, rangeState.to],
    queryFn: () =>
      apiGet<DashboardAnalyticsDto>(
        `/analytics/dashboard${buildQuery({ from: rangeState.from, to: rangeState.to })}`
      ),
    enabled: !invalidRange,
  });

  const overdueQuery = useQuery({
    queryKey: ['reports', 'overdue', 'analytics-preview'],
    queryFn: () => apiGetPaginated<OverdueReportItem>('/reports/overdue?page=1&limit=6'),
  });

  const data = analyticsQuery.data;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        breadcrumb="Analytics / Insights"
        title="Usage Analytics"
        description="Deep collection, borrowing, engagement, and peak-hour metrics computed in MySQL (+05:30)."
        actions={
          <>
            <Link to="/staff/reports" className="pp-btn pp-btn-primary px-4 py-2 text-xs">
              <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reports &amp; CSV</span>
            </Link>
            <Link to="/staff/overdue" className="pp-btn pp-btn-secondary px-4 py-2 text-xs">
              <span>Overdue Queue</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </>
        }
      />

      <DateRangePicker
        preset={rangeState.preset}
        from={rangeState.from}
        to={rangeState.to}
        onChange={setRangeState}
      />

      {invalidRange ? (
        <ErrorState
          title="Invalid date range"
          message="The From date must be earlier than or equal to the To date."
        />
      ) : null}

      {analyticsQuery.isLoading ? <LoadingState rows={6} /> : null}

      {analyticsQuery.isError ? (
        <ErrorState
          message={
            analyticsQuery.error instanceof Error
              ? analyticsQuery.error.message
              : 'Failed to load analytics'
          }
          onRetry={() => void analyticsQuery.refetch()}
        />
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Copies"
              value={data.overview.totalCopies}
              hint={`${data.overview.availableCopies} available · ${data.overview.issuedCopies} issued`}
              icon={BookCopy}
              accent="brand"
            />
            <StatCard
              label="Active Members in Range"
              value={data.overview.activeMembersInRange}
              hint={`of ${data.overview.totalMembers} active member accounts`}
              icon={Users}
              accent="teal"
            />
            <StatCard
              label="Average Borrow Duration"
              value={`${data.overview.averageBorrowingDays} d`}
              hint="Returned loans in selected range"
              icon={Clock}
            />
            <StatCard
              label="Overdue Loans"
              value={data.overview.overdueLoans}
              hint={`${data.overview.visitsInRange} visits recorded in range`}
              icon={ClockAlert}
              accent={data.overview.overdueLoans > 0 ? 'danger' : 'success'}
            />
          </div>

          <AnalyticsCharts data={data} />

          {/* Overdue Snapshot from v_overdue_loans */}
          <section
            className="pp-card min-w-0 max-w-full overflow-hidden p-5"
            aria-labelledby="overdue-snapshot-heading"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="overdue-snapshot-heading" className="pp-section-title">
                  Active Overdue Watchlist
                </h2>
                <p className="pp-supporting mt-0.5 text-xs">
                  Loans past due date ordered by severity from the overdue reporting view
                </p>
              </div>
              <Link
                to="/staff/overdue"
                className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
              >
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                Manage Overdue Loans
              </Link>
            </div>

            {overdueQuery.isLoading ? (
              <LoadingState rows={3} />
            ) : overdueQuery.isError ? (
              <ErrorState
                message={
                  overdueQuery.error instanceof Error
                    ? overdueQuery.error.message
                    : 'Failed to load overdue watchlist'
                }
                onRetry={() => void overdueQuery.refetch()}
              />
            ) : !overdueQuery.data || overdueQuery.data.data.length === 0 ? (
              <EmptyState
                title="No overdue loans"
                description="All currently active loans are within their due dates."
              />
            ) : (
              <div className="w-full max-w-full overflow-x-auto">
                <table className="w-full min-w-[700px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-line uppercase text-muted">
                      <th className="py-2.5 pr-3">Accession</th>
                      <th className="py-2.5 pr-3">Title</th>
                      <th className="py-2.5 pr-3">Member</th>
                      <th className="py-2.5 pr-3">Due Date</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {overdueQuery.data.data.map((row) => (
                      <tr key={row.loanId} className="hover:bg-surface-hover/60">
                        <td className="py-2.5 pr-3 font-mono font-semibold text-ink">
                          {row.accessionNumber}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-ink">{row.title}</td>
                        <td className="py-2.5 pr-3 text-muted">
                          {row.memberName}{' '}
                          {row.memberStudentId ? `(${row.memberStudentId})` : ''}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums text-ink">{row.dueDate}</td>
                        <td className="py-2.5 text-right">
                          <StatusBadge tone="danger">{row.daysOverdue}d overdue</StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
