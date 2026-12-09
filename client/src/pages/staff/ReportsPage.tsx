import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DateRangePicker } from '../../components/ui/DateRangePicker';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  apiGet,
  apiGetPaginated,
  ApiError,
  buildQuery,
  downloadAuthenticatedCsv,
} from '../../lib/api';
import { getPresetDateRange, type DatePreset } from '../../lib/date';
import type {
  CategoryReportItem,
  LoanReportItem,
  MonthlyReportItem,
  OverdueReportItem,
  VisitReportItem,
} from '../../types/api';

type ReportTab = 'loans' | 'overdue' | 'monthly' | 'categories' | 'visits';

export function ReportsPage() {
  const initialRange = getPresetDateRange('90d');
  const [tab, setTab] = useState<ReportTab>('loans');
  const [range, setRange] = useState<{ preset: DatePreset; from: string; to: string }>({
    preset: '90d',
    ...initialRange,
  });
  const [loanStatus, setLoanStatus] = useState('');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const invalidRange = range.from > range.to;

  const loansReport = useQuery({
    queryKey: ['reports', 'loans', range.from, range.to, loanStatus, page],
    queryFn: () =>
      apiGetPaginated<LoanReportItem>(
        `/reports/loans${buildQuery({
          from: range.from,
          to: range.to,
          status: loanStatus,
          page,
          limit: 15,
        })}`
      ),
    enabled: tab === 'loans' && !invalidRange,
  });

  const overdueReport = useQuery({
    queryKey: ['reports', 'overdue', page],
    queryFn: () =>
      apiGetPaginated<OverdueReportItem>(`/reports/overdue${buildQuery({ page, limit: 15 })}`),
    enabled: tab === 'overdue',
  });

  const monthlyReport = useQuery({
    queryKey: ['reports', 'monthly', range.from, range.to],
    queryFn: () =>
      apiGet<MonthlyReportItem[]>(
        `/reports/monthly${buildQuery({ from: range.from, to: range.to })}`
      ),
    enabled: tab === 'monthly' && !invalidRange,
  });

  const categoriesReport = useQuery({
    queryKey: ['reports', 'categories', range.from, range.to],
    queryFn: () =>
      apiGet<CategoryReportItem[]>(
        `/reports/categories${buildQuery({ from: range.from, to: range.to })}`
      ),
    enabled: tab === 'categories' && !invalidRange,
  });

  const visitsReport = useQuery({
    queryKey: ['reports', 'visits', range.from, range.to, page],
    queryFn: () =>
      apiGetPaginated<VisitReportItem>(
        `/reports/visits${buildQuery({ from: range.from, to: range.to, page, limit: 15 })}`
      ),
    enabled: tab === 'visits' && !invalidRange,
  });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await downloadAuthenticatedCsv(
        `/reports/loans.csv${buildQuery({
          from: range.from,
          to: range.to,
          status: loanStatus,
        })}`,
        `pagepulse-loans-${range.from}-to-${range.to}.csv`
      );
      toast.success('Loans CSV exported');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to export CSV');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Library Reports & CSV Export"
        description="Structured SQL and view-backed operational tables with filtered CSV export."
        actions={
          <button
            type="button"
            disabled={exporting || invalidRange}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Exporting...' : 'Export Loans CSV'}
          </button>
        }
      />

      <DateRangePicker
        preset={range.preset}
        from={range.from}
        to={range.to}
        onChange={(next) => {
          setRange(next);
          setPage(1);
        }}
      />

      {invalidRange ? (
        <ErrorState
          title="Invalid date range"
          message="From date must be earlier than or equal to To date."
        />
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['loans', 'Loans Report'],
              ['overdue', 'Overdue Report'],
              ['monthly', 'Monthly Summary'],
              ['categories', 'Category Breakdown'],
              ['visits', 'Visits Log'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === id
                  ? 'bg-navy text-white'
                  : 'border border-line bg-surface text-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'loans' ? (
          <select
            aria-label="Filter loan report status"
            value={loanStatus}
            onChange={(e) => {
              setLoanStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="overdue">Overdue</option>
            <option value="returned">Returned</option>
          </select>
        ) : null}
      </div>

      {/* Loans Tab */}
      {tab === 'loans' ? (
        loansReport.isLoading ? (
          <LoadingState rows={5} />
        ) : loansReport.isError ? (
          <ErrorState
            message={loansReport.error instanceof Error ? loansReport.error.message : 'Failed to load'}
            onRetry={() => void loansReport.refetch()}
          />
        ) : loansReport.data && loansReport.data.data.length === 0 ? (
          <EmptyState title="No data for selected period" />
        ) : loansReport.data ? (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2.5 pr-3">ID</th>
                    <th className="py-2.5 pr-3">Member</th>
                    <th className="py-2.5 pr-3">Title &amp; ISBN</th>
                    <th className="py-2.5 pr-3">Accession</th>
                    <th className="py-2.5 pr-3">Issued</th>
                    <th className="py-2.5 pr-3">Due</th>
                    <th className="py-2.5 pr-3">Returned</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loansReport.data.data.map((row) => (
                    <tr key={row.loanId}>
                      <td className="py-2.5 pr-3 tabular-nums">#{row.loanId}</td>
                      <td className="py-2.5 pr-3">
                        <span className="font-semibold text-ink">{row.memberName}</span>
                        <span className="block text-muted">{row.studentId}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-ink">{row.title}</span>
                        <span className="block text-muted">{row.isbn}</span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono">{row.accessionNumber}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.issueDate}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.dueDate}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-muted">
                        {row.returnedAt ? row.returnedAt.slice(0, 10) : '—'}
                      </td>
                      <td className="py-2.5">
                        {row.status === 'overdue' ? (
                          <StatusBadge tone="danger">Overdue {row.daysOverdue}d</StatusBadge>
                        ) : row.status === 'active' ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Returned</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={loansReport.data.meta} onPageChange={setPage} />
          </div>
        ) : null
      ) : null}

      {/* Overdue Tab */}
      {tab === 'overdue' ? (
        overdueReport.isLoading ? (
          <LoadingState rows={4} />
        ) : overdueReport.isError ? (
          <ErrorState
            message={
              overdueReport.error instanceof Error ? overdueReport.error.message : 'Failed to load'
            }
            onRetry={() => void overdueReport.refetch()}
          />
        ) : overdueReport.data && overdueReport.data.data.length === 0 ? (
          <EmptyState title="No overdue loans" />
        ) : overdueReport.data ? (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2.5 pr-3">Accession</th>
                    <th className="py-2.5 pr-3">Title</th>
                    <th className="py-2.5 pr-3">Borrower</th>
                    <th className="py-2.5 pr-3">Due Date</th>
                    <th className="py-2.5">Days Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {overdueReport.data.data.map((row) => (
                    <tr key={row.loanId}>
                      <td className="py-2.5 pr-3 font-mono font-semibold">{row.accessionNumber}</td>
                      <td className="py-2.5 pr-3 font-medium text-ink">{row.title}</td>
                      <td className="py-2.5 pr-3">
                        {row.memberName} ({row.memberStudentId})
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.dueDate}</td>
                      <td className="py-2.5">
                        <StatusBadge tone="danger">{row.daysOverdue} days</StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={overdueReport.data.meta} onPageChange={setPage} />
          </div>
        ) : null
      ) : null}

      {/* Monthly Tab */}
      {tab === 'monthly' ? (
        monthlyReport.isLoading ? (
          <LoadingState rows={4} />
        ) : monthlyReport.data && monthlyReport.data.length === 0 ? (
          <EmptyState title="No data for selected period" />
        ) : monthlyReport.data ? (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2.5 pr-3">Month</th>
                    <th className="py-2.5 pr-3 text-right">Total Loans</th>
                    <th className="py-2.5 pr-3 text-right">Returned</th>
                    <th className="py-2.5 pr-3 text-right">Active</th>
                    <th className="py-2.5 pr-3 text-right">Unique Borrowers</th>
                    <th className="py-2.5 text-right">Visits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {monthlyReport.data.map((row) => (
                    <tr key={row.month}>
                      <td className="py-2.5 pr-3 font-semibold text-ink">{row.label}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.loanCount}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.returnedCount}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.activeCount}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.uniqueBorrowers}</td>
                      <td className="py-2.5 text-right tabular-nums">{row.visitCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null
      ) : null}

      {/* Categories Tab */}
      {tab === 'categories' ? (
        categoriesReport.isLoading ? (
          <LoadingState rows={4} />
        ) : categoriesReport.data ? (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3 text-right">Active Titles</th>
                    <th className="py-2.5 pr-3 text-right">Total Copies (incl. Archived)</th>
                    <th className="py-2.5 text-right">Loans in Period</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {categoriesReport.data.map((row) => (
                    <tr key={row.categoryId}>
                      <td className="py-2.5 pr-3 font-semibold text-ink">{row.categoryName}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.totalTitles}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{row.totalCopies}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold text-brand">
                        {row.totalLoans}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null
      ) : null}

      {/* Visits Tab */}
      {tab === 'visits' ? (
        visitsReport.isLoading ? (
          <LoadingState rows={4} />
        ) : visitsReport.data && visitsReport.data.data.length === 0 ? (
          <EmptyState title="No data for selected period" />
        ) : visitsReport.data ? (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2.5 pr-3">Member</th>
                    <th className="py-2.5 pr-3">Student ID</th>
                    <th className="py-2.5 pr-3">Check In</th>
                    <th className="py-2.5 pr-3">Check Out</th>
                    <th className="py-2.5 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visitsReport.data.data.map((row) => (
                    <tr key={row.visitId}>
                      <td className="py-2.5 pr-3 font-semibold text-ink">{row.memberName}</td>
                      <td className="py-2.5 pr-3 font-mono">{row.studentId}</td>
                      <td className="py-2.5 pr-3 tabular-nums">{row.checkIn}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-muted">
                        {row.checkOut || 'Open'}
                      </td>
                      <td className="py-2.5 text-right tabular-nums">
                        {row.durationMinutes !== null ? `${row.durationMinutes} min` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={visitsReport.data.meta} onPageChange={setPage} />
          </div>
        ) : null
      ) : null}
    </div>
  );
}
