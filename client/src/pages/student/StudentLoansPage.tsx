import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, buildQuery } from '../../lib/api';
import type { LoanDto } from '../../types/api';

export function StudentLoansPage({ activeOnly = false }: { activeOnly?: boolean }) {
  const [page, setPage] = useState(1);

  const loansQuery = useQuery({
    queryKey: ['my-loans', { activeOnly, page }],
    queryFn: () =>
      apiGetPaginated<LoanDto>(
        `/loans/me${buildQuery({ status: activeOnly ? 'active' : undefined, page, limit: 15 })}`
      ),
  });

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title={activeOnly ? 'My Active Loans' : 'My Borrowing History'}
        description="View your own issued books, due dates, and return history. Renewals are handled by library staff."
      />

      {loansQuery.isLoading ? <LoadingState rows={5} /> : null}
      {loansQuery.isError ? (
        <ErrorState
          message={
            loansQuery.error instanceof Error ? loansQuery.error.message : 'Failed to load loans'
          }
          onRetry={() => void loansQuery.refetch()}
        />
      ) : null}

      {loansQuery.data ? (
        loansQuery.data.data.length === 0 ? (
          <EmptyState
            title={activeOnly ? 'No active loans' : 'No borrowing history yet'}
            description="Visit the library circulation desk to borrow available titles."
          />
        ) : (
          <div className="pp-card min-w-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] divide-y divide-line text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Book Title</th>
                    <th className="whitespace-nowrap px-4 py-3">Accession #</th>
                    <th className="whitespace-nowrap px-4 py-3">Issued</th>
                    <th className="whitespace-nowrap px-4 py-3">Due Date</th>
                    <th className="whitespace-nowrap px-4 py-3">Returned</th>
                    <th className="whitespace-nowrap px-4 py-3">Renewals</th>
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-surface-elevated">
                  {loansQuery.data.data.map((loan) => (
                    <tr
                      key={loan.loanId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="min-w-[180px] px-4 py-3.5 font-semibold text-ink">
                        {loan.title}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-muted">
                        {loan.accessionNumber}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-muted">
                        {loan.issueDate}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold tabular-nums text-ink">
                        {loan.dueDate}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-muted">
                        {loan.returnedAt ? loan.returnedAt.slice(0, 10) : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-muted">
                        {loan.renewalCount} / 2
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {loan.returnedAt ? (
                          <StatusBadge tone="neutral">Returned</StatusBadge>
                        ) : loan.isOverdue ? (
                          <StatusBadge tone="danger">Overdue {loan.daysOverdue}d</StatusBadge>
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
              <Pagination meta={loansQuery.data.meta} onPageChange={setPage} />
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
