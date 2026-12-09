import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeftRight,
  BookCopy,
  BookOpen,
  Clock,
  ClockAlert,
  DoorOpen,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnalyticsCharts } from '../../components/analytics/AnalyticsCharts';
import { DateRangePicker } from '../../components/ui/DateRangePicker';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
import { apiGet, buildQuery } from '../../lib/api';
import { getPresetDateRange, type DatePreset } from '../../lib/date';
import type { DashboardAnalyticsDto } from '../../types/api';

export function StaffOverviewPage({ title = 'Library Overview & Analytics' }: { title?: string }) {
  const initialRange = getPresetDateRange('30d');
  const [rangeState, setRangeState] = useState<{
    preset: DatePreset;
    from: string;
    to: string;
  }>({
    preset: '30d',
    ...initialRange,
  });

  const invalidRange = rangeState.from > rangeState.to;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['analytics', 'dashboard', rangeState.from, rangeState.to],
    queryFn: () =>
      apiGet<DashboardAnalyticsDto>(
        `/analytics/dashboard${buildQuery({ from: rangeState.from, to: rangeState.to })}`
      ),
    enabled: !invalidRange,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description="Live operational metrics and interactive Recharts analytics computed in MySQL (+05:30)."
        actions={
          <>
            <Link
              to="/staff/circulation"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              Issue / Return
            </Link>
            <Link
              to="/staff/reports"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-slate-50"
            >
              View Reports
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

      {isLoading ? <LoadingState rows={6} /> : null}

      {isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Failed to load dashboard analytics'}
          onRetry={() => void refetch()}
        />
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Active Titles"
              value={data.overview.totalTitles}
              hint="Non-archived catalogue titles"
              icon={BookOpen}
              accent="brand"
            />
            <StatCard
              label="Total Copies"
              value={data.overview.totalCopies}
              hint={`${data.overview.availableCopies} available · ${data.overview.issuedCopies} issued`}
              icon={BookCopy}
            />
            <StatCard
              label="Overdue Loans"
              value={data.overview.overdueLoans}
              hint="Due before today (IST)"
              icon={ClockAlert}
              accent={data.overview.overdueLoans > 0 ? 'danger' : 'success'}
            />
            <StatCard
              label="Active Students"
              value={data.overview.totalMembers}
              hint={`${data.overview.activeMembersInRange} active in selected range`}
              icon={Users}
              accent="teal"
            />
            <StatCard
              label="Visits in Range"
              value={data.overview.visitsInRange}
              hint={`${data.range.from} to ${data.range.to}`}
              icon={DoorOpen}
              accent="teal"
            />
            <StatCard
              label="Avg Borrow Days"
              value={`${data.overview.averageBorrowingDays} d`}
              hint="Returned loans in range"
              icon={Clock}
            />
            <StatCard
              label="Available Copies"
              value={data.overview.availableCopies}
              hint="Ready for immediate issue"
              icon={Activity}
              accent="success"
            />
            <StatCard
              label="Active Members in Range"
              value={data.overview.activeMembersInRange}
              hint="With >=1 loan or visit"
              icon={Users}
              accent="brand"
            />
          </div>

          <AnalyticsCharts data={data} />
        </>
      ) : null}
    </div>
  );
}
