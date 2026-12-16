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
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="My Library Visits"
        description="Self check-in and check-out timestamps recorded in Asia/Kolkata (+05:30)."
        actions={
          openVisit ? (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate(openVisit.visitId)}
              className="pp-btn pp-btn-secondary"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {checkOutMutation.isPending ? 'Checking out…' : 'Check Out Now'}
            </button>
          ) : (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="pp-btn pp-btn-primary"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {checkInMutation.isPending ? 'Checking in…' : 'Check In Now'}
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
          <div className="pp-card min-w-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] divide-y divide-line text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3">Check In (IST)</th>
                    <th className="whitespace-nowrap px-4 py-3">Check Out (IST)</th>
                    <th className="whitespace-nowrap px-4 py-3">Duration</th>
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-surface-elevated">
                  {visitsQuery.data.data.map((visit) => (
                    <tr
                      key={visit.visitId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-ink">
                        {new Date(visit.checkIn).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-muted">
                        {visit.checkOut ? new Date(visit.checkOut).toLocaleString() : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-ink">
                        {visit.durationMinutes !== null ? `${visit.durationMinutes} min` : 'Ongoing'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {visit.checkOut ? (
                          <StatusBadge tone="neutral">Completed</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Open</StatusBadge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3">
              <Pagination meta={visitsQuery.data.meta} onPageChange={setPage} />
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
