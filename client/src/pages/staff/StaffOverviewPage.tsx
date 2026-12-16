import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  ClockAlert,
  DoorOpen,
  LibraryBig,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartCard } from '../../components/analytics/ChartCard';
import { DateRangePicker } from '../../components/ui/DateRangePicker';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useChartTheme } from '../../hooks/useChartTheme';
import { apiGet, apiGetPaginated, buildQuery } from '../../lib/api';
import { getPresetDateRange, type DatePreset } from '../../lib/date';
import type { DashboardAnalyticsDto, LoanDto } from '../../types/api';

function getBookMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'BK';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

export function StaffOverviewPage({ title = 'Library Overview & Analytics' }: { title?: string }) {
  const { user } = useAuth();
  const ct = useChartTheme();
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

  const dashboardQuery = useQuery({
    queryKey: ['analytics', 'dashboard', rangeState.from, rangeState.to],
    queryFn: () =>
      apiGet<DashboardAnalyticsDto>(
        `/analytics/dashboard${buildQuery({ from: rangeState.from, to: rangeState.to })}`
      ),
    enabled: !invalidRange,
  });

  const recentLoansQuery = useQuery({
    queryKey: ['loans', 'dashboard-recent'],
    queryFn: () => apiGetPaginated<LoanDto>('/loans?page=1&limit=5'),
  });

  const data = dashboardQuery.data;
  const categoryAllZero = data ? data.categoryBreakdown.every((c) => c.loanCount === 0) : true;
  const totalCategoryLoans = data
    ? data.categoryBreakdown.reduce((sum, c) => sum + c.loanCount, 0)
    : 0;

  const axisTick = { fontSize: 11, fill: ct.textSecondary };
  const legendStyle = { fontSize: '12px', color: ct.textSecondary, paddingTop: '6px' };

  return (
    <div className="min-w-0 space-y-6">
      {/* Editorial Hero Header */}
      <section className="pp-card relative overflow-hidden p-5 sm:p-8">
        <div className="grid min-w-0 items-center gap-6 lg:grid-cols-12">
          <div className="relative z-10 min-w-0 lg:col-span-7">
            <p className="pp-label">{title}</p>
            <h1 className="pp-display mt-2 break-words">
              Welcome back,
              <span className="block">{user?.fullName ?? 'Librarian'}!</span>
            </h1>
            <p className="pp-supporting mt-3 max-w-xl text-sm">
              Here&apos;s what&apos;s happening across your library today. All figures reflect live
              MySQL circulation and visit records ({rangeState.from} to {rangeState.to}).
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to="/staff/analytics" className="pp-btn pp-btn-primary px-5 py-2.5 text-xs">
                <span>View Analytics</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link to="/staff/circulation" className="pp-btn pp-btn-secondary px-4 py-2.5 text-xs">
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Issue / Return</span>
              </Link>
              <Link to="/staff/reports" className="pp-btn pp-btn-secondary px-4 py-2.5 text-xs">
                <span>Reports &amp; CSV</span>
              </Link>
            </div>
          </div>

          {/* Restrained geometric arc & monochrome shelf graphic */}
          <div
            aria-hidden="true"
            className="relative hidden h-48 items-center justify-end lg:col-span-5 lg:flex"
          >
            <svg viewBox="0 0 320 220" fill="none" className="h-full w-full max-w-[300px]">
              <circle cx="215" cy="110" r="102" fill="var(--pp-surface-muted)" />
              <circle
                cx="215"
                cy="110"
                r="82"
                stroke="var(--pp-border)"
                strokeWidth="1.5"
              />
              <path
                d="M168 58V162M190 48V172M212 44V176M234 48V172M256 62V158"
                stroke="var(--pp-text-primary)"
                strokeOpacity="0.22"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <path
                d="M148 92H278M142 132H284"
                stroke="var(--pp-text-primary)"
                strokeOpacity="0.16"
                strokeWidth="2"
              />
              <circle
                cx="116"
                cy="158"
                r="42"
                stroke="var(--pp-accent)"
                strokeOpacity="0.18"
                strokeWidth="16"
              />
            </svg>
          </div>
        </div>
      </section>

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

      {dashboardQuery.isLoading ? <LoadingState rows={6} /> : null}

      {dashboardQuery.isError ? (
        <ErrorState
          message={
            dashboardQuery.error instanceof Error
              ? dashboardQuery.error.message
              : 'Failed to load dashboard analytics'
          }
          onRetry={() => void dashboardQuery.refetch()}
        />
      ) : null}

      {data ? (
        <>
          {/* Primary KPI Grid — 4x2 editorial hierarchy using exact API fields */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Books"
              value={data.overview.totalTitles}
              hint="Non-archived titles"
              icon={BookOpen}
              accent="brand"
            />
            <StatCard
              label="Members"
              value={data.overview.totalMembers}
              hint={`${data.overview.activeMembersInRange} active in range`}
              icon={Users}
            />
            <StatCard
              label="Active Loans"
              value={data.overview.issuedCopies}
              hint="Currently issued copies"
              icon={LibraryBig}
            />
            <StatCard
              label="Library Visits"
              value={data.overview.visitsInRange}
              hint="Check-ins in range"
              icon={DoorOpen}
              accent="teal"
            />
            <StatCard
              label="Total Copies"
              value={data.overview.totalCopies}
              hint="Physical copies tracked"
              icon={BookOpen}
            />
            <StatCard
              label="Available Copies"
              value={data.overview.availableCopies}
              hint="Ready for issue"
              icon={Activity}
              accent="success"
            />
            <StatCard
              label="Overdue Loans"
              value={data.overview.overdueLoans}
              hint="Due before today (IST)"
              icon={ClockAlert}
              accent={data.overview.overdueLoans > 0 ? 'danger' : 'success'}
            />
            <StatCard
              label="Avg Borrow Duration"
              value={`${data.overview.averageBorrowingDays}d`}
              hint="Returned loans in range"
              icon={Activity}
            />
          </div>

          {/* Middle Editorial Row: Trend, Categories, Peak Hours */}
          <div className="grid min-w-0 gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-5">
              <ChartCard
                title="Monthly Borrowing Trend"
                subtitle="Issued vs. returned loans across months"
                isEmpty={data.borrowingTrend.length === 0}
                chart={
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <AreaChart
                        data={data.borrowingTrend}
                        margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="dashLoansFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={ct.primarySeries} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={ct.primarySeries} stopOpacity={0.01} />
                          </linearGradient>
                          <linearGradient id="dashReturnedFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={ct.tertiarySeries} stopOpacity={0.22} />
                            <stop offset="95%" stopColor={ct.tertiarySeries} stopOpacity={0.01} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                        <XAxis dataKey="label" tick={axisTick} stroke={ct.border} />
                        <YAxis allowDecimals={false} tick={axisTick} stroke={ct.border} />
                        <Tooltip
                          contentStyle={ct.tooltipStyle}
                          labelStyle={ct.tooltipLabelStyle}
                          itemStyle={ct.tooltipItemStyle}
                        />
                        <Legend
                          wrapperStyle={legendStyle}
                          formatter={(value) => <span style={{ color: ct.textSecondary }}>{value}</span>}
                        />
                        <Area
                          type="monotone"
                          dataKey="loanCount"
                          name="Loans Issued"
                          stroke={ct.primarySeries}
                          strokeWidth={2}
                          fill="url(#dashLoansFill)"
                          isAnimationActive={ct.animate}
                          animationDuration={550}
                        />
                        <Area
                          type="monotone"
                          dataKey="returnedCount"
                          name="Returned"
                          stroke={ct.tertiarySeries}
                          strokeWidth={2}
                          fill="url(#dashReturnedFill)"
                          isAnimationActive={ct.animate}
                          animationDuration={550}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                }
                table={
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line uppercase text-muted">
                        <th className="py-2 pr-3">Month</th>
                        <th className="py-2 pr-3 text-right">Issued</th>
                        <th className="py-2 text-right">Returned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.borrowingTrend.map((row) => (
                        <tr key={row.month}>
                          <td className="py-2 pr-3 font-medium text-ink">{row.label}</td>
                          <td className="py-2 pr-3 text-right font-semibold tabular-nums text-ink">
                            {row.loanCount}
                          </td>
                          <td className="py-2 text-right font-semibold tabular-nums text-success">
                            {row.returnedCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                }
              />
            </div>

            <div className="min-w-0 lg:col-span-4">
              <ChartCard
                title="Popular Categories"
                subtitle="Borrowing share across subjects"
                isEmpty={categoryAllZero}
                chart={
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <PieChart>
                        <Pie
                          data={data.categoryBreakdown.filter((c) => c.loanCount > 0)}
                          dataKey="loanCount"
                          nameKey="categoryName"
                          cx="50%"
                          cy="48%"
                          innerRadius={48}
                          outerRadius={76}
                          paddingAngle={3}
                          stroke={ct.surface}
                          strokeWidth={2}
                          isAnimationActive={false}
                        >
                          {data.categoryBreakdown
                            .filter((c) => c.loanCount > 0)
                            .map((entry, idx) => {
                              const shades = [
                                ct.primarySeries,
                                ct.tertiarySeries,
                                ct.secondarySeries,
                                ct.isDark ? '#D7A968' : '#A87532',
                                ct.isDark ? '#4B4B4B' : '#B7B2AA',
                              ];
                              return (
                                <Cell
                                  key={entry.categoryId}
                                  fill={shades[idx % shades.length]}
                                />
                              );
                            })}
                        </Pie>
                        <Tooltip
                          contentStyle={ct.tooltipStyle}
                          labelStyle={ct.tooltipLabelStyle}
                          itemStyle={ct.tooltipItemStyle}
                        />
                        <Legend
                          wrapperStyle={legendStyle}
                          formatter={(value) => <span style={{ color: ct.textSecondary }}>{value}</span>}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                }
                table={
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line uppercase text-muted">
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3 text-right">Loans</th>
                        <th className="py-2 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.categoryBreakdown.map((c) => (
                        <tr key={c.categoryId}>
                          <td className="py-2 pr-3 font-medium text-ink">{c.categoryName}</td>
                          <td className="py-2 pr-3 text-right tabular-nums text-ink">
                            {c.loanCount}
                          </td>
                          <td className="py-2 text-right tabular-nums text-muted">
                            {totalCategoryLoans > 0
                              ? `${Math.round((c.loanCount / totalCategoryLoans) * 100)}%`
                              : '0%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                }
              />
            </div>

            <div className="min-w-0 lg:col-span-3">
              <ChartCard
                title="Peak Hours (IST)"
                subtitle="Check-ins by hour"
                isEmpty={data.peakHours.length === 0}
                chart={
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart
                        data={data.peakHours}
                        margin={{ top: 10, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} vertical={false} />
                        <XAxis dataKey="label" tick={axisTick} stroke={ct.border} />
                        <YAxis allowDecimals={false} tick={axisTick} stroke={ct.border} />
                        <Tooltip
                          contentStyle={ct.tooltipStyle}
                          labelStyle={ct.tooltipLabelStyle}
                          itemStyle={ct.tooltipItemStyle}
                        />
                        <Bar
                          dataKey="visitCount"
                          name="Visits"
                          fill={ct.primarySeries}
                          radius={[6, 6, 0, 0]}
                          isAnimationActive={ct.animate}
                          animationDuration={550}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                }
                table={
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-line uppercase text-muted">
                        <th className="py-2 pr-3">Hour</th>
                        <th className="py-2 text-right">Visits</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.peakHours.map((h) => (
                        <tr key={h.hour}>
                          <td className="py-2 pr-3 tabular-nums font-medium text-ink">{h.label}</td>
                          <td className="py-2 text-right tabular-nums font-semibold text-ink">
                            {h.visitCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                }
              />
            </div>
          </div>

          {/* Bottom Editorial Row: Top Borrowed Books & Recent Activity */}
          <div className="grid min-w-0 gap-6 lg:grid-cols-12">
            <section className="pp-card min-w-0 p-5 lg:col-span-7" aria-labelledby="top-books-heading">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 id="top-books-heading" className="pp-section-title">
                    Top Borrowed Books
                  </h2>
                  <p className="pp-supporting mt-0.5 text-xs">
                    Most circulated titles in the selected range
                  </p>
                </div>
                <Link
                  to="/staff/books"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                >
                  View All
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {data.popularBooks.length === 0 ? (
                <EmptyState title="No data for selected period" />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
                  {data.popularBooks.slice(0, 5).map((book, idx) => (
                    <Link
                      key={book.bookId}
                      to={`/staff/books/${book.bookId}`}
                      className="group flex flex-col justify-between rounded-card border border-line bg-surface-elevated p-3.5 transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <div>
                        <div className="flex aspect-[3/4] flex-col justify-between rounded-lg border border-line bg-surface-muted p-3">
                          <span className="tabular-nums text-[10px] font-semibold uppercase tracking-widest text-muted">
                            #{idx + 1}
                          </span>
                          <span className="font-display text-2xl font-extrabold tracking-tight text-ink">
                            {getBookMonogram(book.title)}
                          </span>
                          <span className="line-clamp-3 text-xs font-semibold leading-snug text-ink">
                            {book.title}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-line pt-2.5 text-[11px] tabular-nums">
                        <p className="font-semibold text-ink">{book.loanCount} loans</p>
                        <p className="text-muted">
                          {book.uniqueBorrowers ?? 0}{' '}
                          {(book.uniqueBorrowers ?? 0) === 1 ? 'borrower' : 'borrowers'}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="pp-card min-w-0 p-5 lg:col-span-5" aria-labelledby="recent-activity-heading">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 id="recent-activity-heading" className="pp-section-title">
                    Recent Activity
                  </h2>
                  <p className="pp-supporting mt-0.5 text-xs">
                    Latest circulation records from MySQL
                  </p>
                </div>
                <Link
                  to="/staff/circulation"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
                >
                  View All
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {recentLoansQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : recentLoansQuery.isError ? (
                <ErrorState
                  message={
                    recentLoansQuery.error instanceof Error
                      ? recentLoansQuery.error.message
                      : 'Failed to load recent loans'
                  }
                  onRetry={() => void recentLoansQuery.refetch()}
                />
              ) : !recentLoansQuery.data ||
                !Array.isArray(recentLoansQuery.data.data) ||
                recentLoansQuery.data.data.length === 0 ? (
                <EmptyState title="No recent circulation activity" />
              ) : (
                <ul className="divide-y divide-border">
                  {recentLoansQuery.data.data.map((loan) => (
                    <li
                      key={loan.loanId}
                      className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{loan.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {loan.memberName} · <span className="font-mono">{loan.accessionNumber}</span>
                        </p>
                        <p className="mt-0.5 tabular-nums text-[11px] text-muted">
                          Issued {loan.issueDate} · Due {loan.dueDate}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {loan.returnedAt ? (
                          <StatusBadge tone="neutral">Returned</StatusBadge>
                        ) : loan.isOverdue ? (
                          <StatusBadge tone="danger">Overdue {loan.daysOverdue}d</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Active</StatusBadge>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
