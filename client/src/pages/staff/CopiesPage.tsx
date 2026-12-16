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
    mutationFn: ({
      copyId,
      nextStatus,
    }: {
      copyId: number;
      nextStatus: 'available' | 'maintenance' | 'lost';
    }) => apiPatch(`/copies/${copyId}/status`, { status: nextStatus }),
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
    <div className="space-y-6">
      <PageHeader
        title="Physical Copies Inventory"
        description="Track every accession-numbered physical copy across circulation, maintenance, and loss states."
      />

      <div className="pp-card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search accession #, title, or ISBN..."
            aria-label="Search copies"
            className="pp-input pl-9"
          />
        </div>
        <select
          aria-label="Filter by copy status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="pp-input"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="issued">Issued</option>
          <option value="maintenance">Maintenance</option>
          <option value="lost">Lost</option>
        </select>
      </div>

      {copiesQuery.isLoading ? (
        <LoadingState rows={6} />
      ) : copiesQuery.isError ? (
        <ErrorState
          message={
            copiesQuery.error instanceof Error ? copiesQuery.error.message : 'Failed to load copies'
          }
          onRetry={() => void copiesQuery.refetch()}
        />
      ) : !copiesQuery.data || copiesQuery.data.data.length === 0 ? (
        <EmptyState title="No physical copies match your filter" />
      ) : (
        <div className="pp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Accession #</th>
                  <th className="px-4 py-3">Title &amp; ISBN</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-elevated">
                {copiesQuery.data.data.map((copy) => (
                  <tr
                    key={copy.copyId}
                    className="transition-colors duration-fast hover:bg-surface-hover"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-ink">
                      {copy.accessionNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/staff/books/${copy.bookId}`}
                        className="font-semibold text-ink hover:underline"
                      >
                        {copy.bookTitle ?? `Book #${copy.bookId}`}
                      </Link>
                      <p className="font-mono text-xs text-ink-secondary">
                        {copy.isbn}
                        {copy.borrowerName ? ` · Held by ${copy.borrowerName}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={statusTone(copy.status)}>{copy.status}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {copy.status === 'issued' ? (
                        <span className="text-xs italic text-ink-secondary">Issued</span>
                      ) : (
                        <select
                          aria-label={`Change status for ${copy.accessionNumber}`}
                          value={copy.status}
                          disabled={statusMutation.isPending}
                          onChange={(e) =>
                            statusMutation.mutate({
                              copyId: copy.copyId,
                              nextStatus: e.target.value as 'available' | 'maintenance' | 'lost',
                            })
                          }
                          className="pp-input inline-block w-auto py-1 text-xs"
                        >
                          <option value="available">Available</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="lost">Lost</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3">
            <Pagination meta={copiesQuery.data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}
    </div>
  );
}
