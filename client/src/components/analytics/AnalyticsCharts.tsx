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
import type { DashboardAnalyticsDto } from '../../types/api';
import { ChartCard } from './ChartCard';

const COPY_STATUS_COLORS: Record<string, string> = {
  available: '#16803C',
  issued: '#3867D6',
  maintenance: '#B54708',
  lost: '#B42318',
};

const MEMBER_ACTIVITY_COLORS: Record<string, string> = {
  Active: '#16A085',
  Inactive: '#CBD5E1',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E4E7EC',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#172033',
};

export function AnalyticsCharts({ data }: { data: DashboardAnalyticsDto }) {
  const categoryAllZero = data.categoryBreakdown.every((c) => c.loanCount === 0);
  const memberTotal = data.memberActivity.reduce((s, m) => s + m.count, 0);
  const availabilityTotal = data.availabilityBreakdown.reduce((s, a) => s + a.count, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 1. Monthly Borrowing Trend */}
      <ChartCard
        title="Monthly Borrowing Trend"
        subtitle="Issued loans vs. returned loans by month"
        isEmpty={data.borrowingTrend.length === 0}
        chart={
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data.borrowingTrend}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="loansFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3867D6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3867D6" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="returnedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A085" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#16A085" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#667085' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="loanCount"
                  name="Loans Issued"
                  stroke="#3867D6"
                  strokeWidth={2}
                  fill="url(#loansFill)"
                />
                <Area
                  type="monotone"
                  dataKey="returnedCount"
                  name="Returned"
                  stroke="#16A085"
                  strokeWidth={2}
                  fill="url(#returnedFill)"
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
                  <td className="py-2 pr-4 text-right tabular-nums text-brand font-semibold">
                    {row.loanCount}
                  </td>
                  <td className="py-2 text-right tabular-nums text-teal font-semibold">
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
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.categoryBreakdown}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} />
                <YAxis
                  type="category"
                  dataKey="categoryName"
                  width={130}
                  tick={{ fontSize: 11, fill: '#172033' }}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="loanCount" name="Loans" fill="#3867D6" radius={[0, 6, 6, 0]} />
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
                  <td className="py-2 text-right tabular-nums font-semibold text-brand">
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
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.popularBooks}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} />
                <YAxis
                  type="category"
                  dataKey="title"
                  width={155}
                  tick={{ fontSize: 11, fill: '#172033' }}
                  tickFormatter={(v: string) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)}
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="loanCount" name="Loans" fill="#3867D6" radius={[0, 4, 4, 0]} />
                <Bar
                  dataKey="uniqueBorrowers"
                  name="Unique Borrowers"
                  fill="#16A085"
                  radius={[0, 4, 4, 0]}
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
                  <td className="py-2 pr-4 text-right tabular-nums">{b.loanCount}</td>
                  <td className="py-2 text-right tabular-nums">{b.uniqueBorrowers}</td>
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
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.peakHours}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#667085' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#667085' }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="visitCount" name="Visits" fill="#16A085" radius={[6, 6, 0, 0]} />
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
                  <td className="py-2 pr-4 tabular-nums font-medium text-ink">{h.label}</td>
                  <td className="py-2 text-right tabular-nums font-semibold text-teal">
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
        subtitle="Active student accounts with >=1 loan or visit vs. inactive"
        isEmpty={memberTotal === 0}
        chart={
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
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
                >
                  {data.memberActivity.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={MEMBER_ACTIVITY_COLORS[entry.status] ?? '#94A3B8'}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        }
        table={
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line uppercase text-muted">
                <th className="py-2 pr-4">Engagement</th>
                <th className="py-2 text-right">Students</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.memberActivity.map((item) => (
                <tr key={item.status}>
                  <td className="py-2 pr-4 font-medium text-ink">{item.status}</td>
                  <td className="py-2 text-right tabular-nums font-semibold">{item.count}</td>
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
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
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
                >
                  {data.availabilityBreakdown.map((entry) => (
                    <Cell
                      key={entry.status}
                      fill={COPY_STATUS_COLORS[entry.status] ?? '#667085'}
                    />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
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
                  <td className="py-2 pr-4 capitalize font-medium text-ink">{item.status}</td>
                  <td className="py-2 text-right tabular-nums font-semibold">{item.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        }
      />
    </div>
  );
}
