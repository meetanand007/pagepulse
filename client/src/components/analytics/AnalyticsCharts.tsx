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
import { useChartTheme } from '../../hooks/useChartTheme';
import type { DashboardAnalyticsDto } from '../../types/api';
import { ChartCard } from './ChartCard';

export function AnalyticsCharts({ data }: { data: DashboardAnalyticsDto }) {
  const ct = useChartTheme();
  const categoryAllZero = data.categoryBreakdown.every((c) => c.loanCount === 0);
  const memberTotal = data.memberActivity.reduce((s, m) => s + m.count, 0);
  const availabilityTotal = data.availabilityBreakdown.reduce((s, a) => s + a.count, 0);

  const axisTick = { fontSize: 11, fill: ct.textSecondary };
  const categoryAxisTick = { fontSize: 11, fill: ct.textPrimary };
  const legendStyle = { fontSize: '12px', color: ct.textSecondary, paddingTop: '8px' };

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2">
      {/* 1. Monthly Borrowing Trend */}
      <ChartCard
        title="Monthly Borrowing Trend"
        subtitle="Issued loans vs. returned loans by month"
        isEmpty={data.borrowingTrend.length === 0}
        chart={
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <AreaChart
                data={data.borrowingTrend}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="loansFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={ct.primarySeries} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={ct.primarySeries} stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="returnedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={ct.tertiarySeries} stopOpacity={0.24} />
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
                  fill="url(#loansFill)"
                  isAnimationActive={ct.animate}
                  animationDuration={550}
                />
                <Area
                  type="monotone"
                  dataKey="returnedCount"
                  name="Returned"
                  stroke={ct.tertiarySeries}
                  strokeWidth={2}
                  fill="url(#returnedFill)"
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
                <th className="py-2 pr-4">Month</th>
                <th className="py-2 pr-4 text-right">Loans Issued</th>
                <th className="py-2 text-right">Returned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.borrowingTrend.map((row) => (
                <tr key={row.month}>
                  <td className="py-2 pr-4 font-medium text-ink">{row.label}</td>
                  <td className="py-2 pr-4 text-right font-semibold tabular-nums text-ink">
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

      {/* 2. Category Borrowing */}
      <ChartCard
        title="Category Borrowing"
        subtitle="Loan demand across active categories"
        isEmpty={categoryAllZero}
        chart={
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={data.categoryBreakdown}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={axisTick} stroke={ct.border} />
                <YAxis
                  type="category"
                  dataKey="categoryName"
                  width={130}
                  tick={categoryAxisTick}
                  stroke={ct.border}
                />
                <Tooltip
                  contentStyle={ct.tooltipStyle}
                  labelStyle={ct.tooltipLabelStyle}
                  itemStyle={ct.tooltipItemStyle}
                />
                <Bar
                  dataKey="loanCount"
                  name="Loans"
                  fill={ct.primarySeries}
                  radius={[0, 6, 6, 0]}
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
                <th className="py-2 pr-4">Category</th>
                <th className="py-2 text-right">Loans</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.categoryBreakdown.map((c) => (
                <tr key={c.categoryId}>
                  <td className="py-2 pr-4 font-medium text-ink">{c.categoryName}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-ink">
                    {c.loanCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />

      {/* 3. Popular Books */}
      <ChartCard
        title="Popular Titles"
        subtitle="Top borrowed active books and unique borrowers"
        isEmpty={data.popularBooks.length === 0}
        chart={
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={data.popularBooks}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={ct.gridColor} horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={axisTick} stroke={ct.border} />
                <YAxis
                  type="category"
                  dataKey="title"
                  width={155}
                  tick={categoryAxisTick}
                  stroke={ct.border}
                  tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)}
                />
                <Tooltip
                  contentStyle={ct.tooltipStyle}
                  labelStyle={ct.tooltipLabelStyle}
                  itemStyle={ct.tooltipItemStyle}
                />
                <Legend
                  wrapperStyle={legendStyle}
                  formatter={(value) => <span style={{ color: ct.textSecondary }}>{value}</span>}
                />
                <Bar
                  dataKey="loanCount"
                  name="Loans"
                  fill={ct.primarySeries}
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={ct.animate}
                  animationDuration={550}
                />
                <Bar
                  dataKey="uniqueBorrowers"
                  name="Unique Borrowers"
                  fill={ct.tertiarySeries}
                  radius={[0, 4, 4, 0]}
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
                <th className="py-2 pr-4">Title</th>
                <th className="py-2 pr-4 text-right">Loans</th>
                <th className="py-2 text-right">Unique Borrowers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.popularBooks.map((b) => (
                <tr key={b.bookId}>
                  <td className="py-2 pr-4 font-medium text-ink">{b.title}</td>
                  <td className="py-2 pr-4 text-right tabular-nums text-ink">{b.loanCount}</td>
                  <td className="py-2 text-right tabular-nums text-success">
                    {b.uniqueBorrowers}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />

      {/* 4. Peak Visiting Hours */}
      <ChartCard
        title="Peak Visiting Hours (IST)"
        subtitle="Library check-ins grouped by Asia/Kolkata hour"
        isEmpty={data.peakHours.length === 0}
        chart={
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={data.peakHours}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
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
                  fill={ct.tertiarySeries}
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
                <th className="py-2 pr-4">Hour (IST)</th>
                <th className="py-2 text-right">Visits</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.peakHours.map((h) => (
                <tr key={h.hour}>
                  <td className="py-2 pr-4 font-medium tabular-nums text-ink">{h.label}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-success">
                    {h.visitCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />

      {/* 5. Member Activity */}
      <ChartCard
        title="Student Activity in Period"
        subtitle="Active member accounts with >=1 loan or visit vs. inactive"
        isEmpty={memberTotal === 0}
        chart={
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={data.memberActivity}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={82}
                  paddingAngle={3}
                  stroke={ct.surface}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.memberActivity.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={ct.memberActivityColors[entry.status] ?? ct.secondarySeries}
                    />
                  ))}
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
                <th className="py-2 pr-4">Engagement</th>
                <th className="py-2 text-right">Members</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.memberActivity.map((item) => (
                <tr key={item.status}>
                  <td className="py-2 pr-4 font-medium text-ink">{item.status}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-ink">
                    {item.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />

      {/* 6. Copy Availability */}
      <ChartCard
        title="Copy Availability Breakdown"
        subtitle="Current physical copy status across the collection"
        isEmpty={availabilityTotal === 0}
        chart={
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <PieChart>
                <Pie
                  data={data.availabilityBreakdown}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={82}
                  paddingAngle={3}
                  stroke={ct.surface}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.availabilityBreakdown.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={ct.copyStatusColors[entry.status] ?? ct.secondarySeries}
                    />
                  ))}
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
                <th className="py-2 pr-4">Copy Status</th>
                <th className="py-2 text-right">Count</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.availabilityBreakdown.map((item) => (
                <tr key={item.status}>
                  <td className="py-2 pr-4 font-medium capitalize text-ink">{item.status}</td>
                  <td className="py-2 text-right font-semibold tabular-nums text-ink">
                    {item.count}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />
    </div>
  );
}
