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
    <div className="space-y-5">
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
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
                    <th className="py-2.5 pr-4">Book Title</th>
                    <th className="py-2.5 pr-4">Accession #</th>
                    <th className="py-2.5 pr-4">Issued</th>
                    <th className="py-2.5 pr-4">Due Date</th>
                    <th className="py-2.5 pr-4">Returned</th>
                    <th className="py-2.5 pr-4">Renewals</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loansQuery.data.data.map((loan) => (
                    <tr key={loan.loanId}>
                      <td className="py-3 pr-4 font-semibold text-ink">{loan.title}</td>
                      <td className="py-3 pr-4 font-mono text-xs">{loan.accessionNumber}</td>
                      <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                        {loan.issueDate}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-xs text-ink">{loan.dueDate}</td>
                      <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                        {loan.returnedAt ? loan.returnedAt.slice(0, 10) : '—'}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                        {loan.renewalCount} / 2
                      </td>
                      <td className="py-3">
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
            <Pagination meta={loansQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}
    </div>
  );
}
