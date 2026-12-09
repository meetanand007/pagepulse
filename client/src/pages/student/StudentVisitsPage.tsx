import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, apiPost, ApiError, buildQuery } from '../../lib/api';
import type { VisitDto } from '../../types/api';

export function StudentVisitsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const visitsQuery = useQuery({
    queryKey: ['my-visits', page],
    queryFn: () => apiGetPaginated<VisitDto>(`/visits/me${buildQuery({ page, limit: 15 })}`),
  });

  const openVisit = visitsQuery.data?.data.find((v) => v.checkOut === null);

  const checkInMutation = useMutation({
    mutationFn: () => apiPost('/visits/check-in', {}),
    onSuccess: () => {
      toast.success('Checked in to library');
      void queryClient.invalidateQueries({ queryKey: ['my-visits'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to check in');
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: (visitId: number) => apiPost(`/visits/${visitId}/check-out`),
    onSuccess: () => {
      toast.success('Checked out of library');
      void queryClient.invalidateQueries({ queryKey: ['my-visits'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to check out');
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Library Visits"
        description="Self check-in and check-out timestamps recorded in Asia/Kolkata (+05:30)."
        actions={
          openVisit ? (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate(openVisit.visitId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {checkOutMutation.isPending ? 'Checking out...' : 'Check Out Now'}
            </button>
          ) : (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {checkInMutation.isPending ? 'Checking in...' : 'Check In Now'}
            </button>
          )
        }
      />

      {visitsQuery.isLoading ? <LoadingState rows={4} /> : null}
      {visitsQuery.isError ? (
        <ErrorState
          message={
            visitsQuery.error instanceof Error ? visitsQuery.error.message : 'Failed to load visits'
          }
          onRetry={() => void visitsQuery.refetch()}
        />
      ) : null}

      {visitsQuery.data ? (
        visitsQuery.data.data.length === 0 ? (
          <EmptyState title="No library visits recorded yet" />
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
                    <th className="py-2.5 pr-4">Check In (IST)</th>
                    <th className="py-2.5 pr-4">Check Out (IST)</th>
                    <th className="py-2.5">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visitsQuery.data.data.map((v) => (
                    <tr key={v.visitId}>
                      <td className="py-3 pr-4 tabular-nums text-xs text-ink">{v.checkIn}</td>
                      <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                        {v.checkOut || <StatusBadge tone="teal">Currently Checked In</StatusBadge>}
                      </td>
                      <td className="py-3 tabular-nums text-xs">
                        {v.durationMinutes !== null ? `${v.durationMinutes} min` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={visitsQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}
    </div>
  );
}
