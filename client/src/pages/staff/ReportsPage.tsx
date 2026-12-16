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
      toast.success('Loans CSV report downloaded');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Unable to export CSV');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operational Reports & CSV Exports"
        description="Live read-only SQL view and table reports for circulation, overdue accounts, category demand, and reading-room visits."
        actions={
          <button
            type="button"
            disabled={exporting || invalidRange}
            onClick={() => void handleExportCsv()}
            className="pp-btn pp-btn-primary"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Exporting…' : 'Export Loans CSV'}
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
          message="Ensure the From date is earlier than or equal to the To date."
        />
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Report dataset"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1 sm:rounded-full"
        >
          {(
            [
              { id: 'loans', label: 'Loan History' },
              { id: 'overdue', label: 'Overdue Items' },
              { id: 'monthly', label: 'Monthly Summary' },
              { id: 'categories', label: 'Category Metrics' },
              { id: 'visits', label: 'Visit Logs' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(item.id);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors duration-fast ${
                  active ? 'bg-accent text-accent-contrast' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {tab === 'loans' ? (
          <select
            aria-label="Filter loan status for report and CSV"
            value={loanStatus}
            onChange={(e) => {
              setLoanStatus(e.target.value);
              setPage(1);
            }}
            className="pp-input w-full sm:w-48"
          >
            <option value="">All Loan Statuses</option>
            <option value="active">Active</option>
            <option value="overdue">Overdue</option>
            <option value="returned">Returned</option>
          </select>
        ) : null}
      </div>

      {/* Loans Report */}
      {tab === 'loans' ? (
        loansReport.isLoading ? (
          <LoadingState rows={5} />
        ) : loansReport.isError ? (
          <ErrorState
            message={
              loansReport.error instanceof Error ? loansReport.error.message : 'Failed to load loans report'
            }
            onRetry={() => void loansReport.refetch()}
          />
        ) : !loansReport.data || loansReport.data.data.length === 0 ? (
          <EmptyState title="No loans in selected range" />
        ) : (
          <div className="pp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Accession #</th>
                    <th className="px-4 py-3">Book Title</th>
                    <th className="px-4 py-3">Borrower</th>
                    <th className="whitespace-nowrap px-4 py-3">Issue Date</th>
                    <th className="whitespace-nowrap px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {loansReport.data.data.map((row) => (
                    <tr
                      key={row.loanId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {row.accessionNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{row.title}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{row.memberName}</p>
                        <p className="font-mono text-xs text-ink-secondary">
                          {row.studentId ?? '—'}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink-secondary">
                        {row.issueDate}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-ink">
                        {row.dueDate}
                      </td>
                      <td className="px-4 py-3">
                        {row.status === 'returned' ? (
                          <StatusBadge tone="neutral">Returned</StatusBadge>
                        ) : row.status === 'overdue' ? (
                          <StatusBadge tone="danger">Overdue ({row.daysOverdue}d)</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Active</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3">
              <Pagination meta={loansReport.data.meta} onPageChange={setPage} />
            </div>
          </div>
        )
      ) : null}

      {/* Overdue Report */}
      {tab === 'overdue' ? (
        overdueReport.isLoading ? (
          <LoadingState rows={5} />
        ) : overdueReport.isError ? (
          <ErrorState
            message={
              overdueReport.error instanceof Error
                ? overdueReport.error.message
                : 'Failed to load overdue items'
            }
            onRetry={() => void overdueReport.refetch()}
          />
        ) : !overdueReport.data || overdueReport.data.data.length === 0 ? (
          <EmptyState
            title="Zero overdue loans"
            description="All issued library copies are currently within their due dates."
          />
        ) : (
          <div className="pp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Accession #</th>
                    <th className="px-4 py-3">Book Title</th>
                    <th className="px-4 py-3">Borrower</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3 text-right">Days Overdue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {overdueReport.data.data.map((row) => (
                    <tr
                      key={row.loanId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {row.accessionNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">{row.title}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{row.memberName}</p>
                        <p className="font-mono text-xs text-ink-secondary">
                          {row.memberStudentId ?? '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-ink-secondary">
                        {row.dueDate}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <StatusBadge tone="danger">{row.daysOverdue}d overdue</StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3">
              <Pagination meta={overdueReport.data.meta} onPageChange={setPage} />
            </div>
          </div>
        )
      ) : null}

      {/* Monthly Summary */}
      {tab === 'monthly' ? (
        monthlyReport.isLoading ? (
          <LoadingState rows={5} />
        ) : monthlyReport.isError ? (
          <ErrorState
            message="Failed to load monthly summary"
            onRetry={() => void monthlyReport.refetch()}
          />
        ) : !monthlyReport.data || monthlyReport.data.length === 0 ? (
          <EmptyState title="No monthly circulation data in selected range" />
        ) : (
          <div className="pp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Loans Issued</th>
                    <th className="px-4 py-3 text-right">Returned</th>
                    <th className="px-4 py-3 text-right">Active</th>
                    <th className="px-4 py-3 text-right">Unique Borrowers</th>
                    <th className="px-4 py-3 text-right">Visits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {monthlyReport.data.map((row) => (
                    <tr
                      key={row.month}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3 font-semibold text-ink">{row.label}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">{row.loanCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {row.returnedCount}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {row.activeCount}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">
                        {row.uniqueBorrowers}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">{row.visitCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {/* Category Metrics */}
      {tab === 'categories' ? (
        categoriesReport.isLoading ? (
          <LoadingState rows={5} />
        ) : categoriesReport.isError ? (
          <ErrorState
            message="Failed to load category metrics"
            onRetry={() => void categoriesReport.refetch()}
          />
        ) : !categoriesReport.data || categoriesReport.data.length === 0 ? (
          <EmptyState title="No category activity in selected range" />
        ) : (
          <div className="pp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Titles</th>
                    <th className="px-4 py-3 text-right">Physical Copies</th>
                    <th className="px-4 py-3 text-right">Loans in Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {categoriesReport.data.map((row) => (
                    <tr
                      key={row.categoryId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3 font-semibold text-ink">{row.categoryName}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">{row.totalTitles}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink">{row.totalCopies}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">
                        {row.totalLoans}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : null}

      {/* Visit Logs */}
      {tab === 'visits' ? (
        visitsReport.isLoading ? (
          <LoadingState rows={5} />
        ) : visitsReport.isError ? (
          <ErrorState
            message="Failed to load visit logs"
            onRetry={() => void visitsReport.refetch()}
          />
        ) : !visitsReport.data || visitsReport.data.data.length === 0 ? (
          <EmptyState title="No visit logs in selected range" />
        ) : (
          <div className="pp-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Check-In</th>
                    <th className="px-4 py-3">Check-Out</th>
                    <th className="px-4 py-3 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {visitsReport.data.data.map((row) => (
                    <tr
                      key={row.visitId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{row.memberName}</p>
                        <p className="font-mono text-xs text-ink-secondary">
                          {row.studentId ?? '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {row.department || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-ink">
                        {new Date(row.checkIn).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-ink-secondary">
                        {row.checkOut ? new Date(row.checkOut).toLocaleString() : 'Open'}
                      </td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-ink">
                        {row.durationMinutes !== null ? `${row.durationMinutes} min` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3">
              <Pagination meta={visitsReport.data.meta} onPageChange={setPage} />
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
