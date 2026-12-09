import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, apiPatch, ApiError, buildQuery } from '../../lib/api';
import type { CopyDto, CopyStatus } from '../../types/api';

export function CopiesPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const copiesQuery = useQuery({
    queryKey: ['copies', { search, status, page }],
    queryFn: () =>
      apiGetPaginated<CopyDto>(
        `/copies${buildQuery({ search, status, page, limit: 15 })}`
      ),
  });

  const statusMutation = useMutation({
    mutationFn: ({ copyId, nextStatus }: { copyId: number; nextStatus: 'available' | 'maintenance' | 'lost' }) =>
      apiPatch(`/copies/${copyId}/status`, { status: nextStatus }),
    onSuccess: () => {
      toast.success('Copy status updated');
      void queryClient.invalidateQueries({ queryKey: ['copies'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update copy status');
    },
  });

  const statusTone = (s: CopyStatus) => {
    switch (s) {
      case 'available':
        return 'success';
      case 'issued':
        return 'info';
      case 'maintenance':
        return 'warning';
      case 'lost':
        return 'danger';
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Physical Copies Inventory"
        description="Track every accession-numbered physical copy across circulation, maintenance, and loss states."
      />

      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search accession #, title, or ISBN..."
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by copy status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="issued">Issued</option>
          <option value="maintenance">Maintenance</option>
          <option value="lost">Lost</option>
        </select>
      </div>

      {copiesQuery.isLoading ? <LoadingState rows={6} /> : null}
      {copiesQuery.isError ? (
        <ErrorState
          message={
            copiesQuery.error instanceof Error ? copiesQuery.error.message : 'Failed to load copies'
          }
          onRetry={() => void copiesQuery.refetch()}
        />
      ) : null}

      {copiesQuery.data ? (
        copiesQuery.data.data.length === 0 ? (
          <EmptyState title="No physical copies match your filter" />
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
                    <th className="py-3 pr-4">Accession #</th>
                    <th className="py-3 pr-4">Book Title &amp; ISBN</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Borrower / Due</th>
                    <th className="py-3 text-right">Change Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {copiesQuery.data.data.map((copy) => (
                    <tr key={copy.copyId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-ink">
                        {copy.accessionNumber}
                      </td>
                      <td className="py-3 pr-4">
                        <Link
                          to={`/staff/books/${copy.bookId}`}
                          className="font-semibold text-ink hover:text-brand"
                        >
                          {copy.bookTitle}
                        </Link>
                        <p className="text-xs text-muted">ISBN: {copy.isbn}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge tone={statusTone(copy.status)}>{copy.status}</StatusBadge>
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted">
                        {copy.borrowerName ? `${copy.borrowerName} (Due ${copy.dueDate})` : '—'}
                      </td>
                      <td className="py-3 text-right">
                        {copy.status === 'issued' ? (
                          <span className="text-xs text-muted">Protected (active loan)</span>
                        ) : (
                          <select
                            aria-label={`Status for ${copy.accessionNumber}`}
                            value={copy.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                copyId: copy.copyId,
                                nextStatus: e.target.value as 'available' | 'maintenance' | 'lost',
                              })
                            }
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs"
                          >
                            <option value="available">available</option>
                            <option value="maintenance">maintenance</option>
                            <option value="lost">lost</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={copiesQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}
    </div>
  );
}
