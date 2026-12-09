import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DoorOpen, LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, apiPost, ApiError, buildQuery } from '../../lib/api';
import type { MemberDto, VisitDto } from '../../types/api';

export function VisitsPage() {
  const queryClient = useQueryClient();
  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [openOnly, setOpenOnly] = useState(false);
  const [page, setPage] = useState(1);

  const membersQuery = useQuery({
    queryKey: ['members', 'for-visit'],
    queryFn: () => apiGetPaginated<MemberDto>('/members?isActive=true&page=1&limit=100'),
  });

  const visitsQuery = useQuery({
    queryKey: ['visits', { openOnly, page }],
    queryFn: () =>
      apiGetPaginated<VisitDto>(
        `/visits${buildQuery({ openOnly: openOnly ? 'true' : undefined, page, limit: 15 })}`
      ),
  });

  const checkInMutation = useMutation({
    mutationFn: () => apiPost('/visits/check-in', { memberId: Number(selectedMemberId) }),
    onSuccess: () => {
      toast.success('Student checked in');
      setSelectedMemberId('');
      void queryClient.invalidateQueries({ queryKey: ['visits'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to check in student');
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: (visitId: number) => apiPost(`/visits/${visitId}/check-out`),
    onSuccess: () => {
      toast.success('Visit checked out');
      void queryClient.invalidateQueries({ queryKey: ['visits'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to check out visit');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Visits"
        description="Record student check-ins and check-outs. Each student may have at most one open visit."
      />

      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <DoorOpen className="h-5 w-5 text-teal" />
          <h2 className="text-base font-bold text-ink">Record Student Check-In</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedMemberId) checkInMutation.mutate();
          }}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label htmlFor="visit-member" className="block text-xs font-medium text-ink">
              Active Student Member
            </label>
            <select
              id="visit-member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value ? Number(e.target.value) : '')}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="">Select active student...</option>
              {membersQuery.data?.data.map((m) => (
                <option key={m.memberId} value={m.memberId}>
                  {m.fullName} ({m.studentId})
                  {m.openVisits > 0 ? ' [Already Checked In]' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={!selectedMemberId || checkInMutation.isPending}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {checkInMutation.isPending ? 'Recording...' : 'Check In'}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">Visit Log</h2>
          <label className="flex items-center gap-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => {
                setOpenOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-line text-brand"
            />
            Open Visits Only
          </label>
        </div>

        {visitsQuery.isLoading ? <LoadingState rows={5} /> : null}
        {visitsQuery.isError ? (
          <ErrorState
            message={visitsQuery.error instanceof Error ? visitsQuery.error.message : 'Failed to load visits'}
            onRetry={() => void visitsQuery.refetch()}
          />
        ) : null}

        {visitsQuery.data ? (
          visitsQuery.data.data.length === 0 ? (
            <EmptyState title="No visit records found" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase text-muted">
                      <th className="py-2.5 pr-4">Student</th>
                      <th className="py-2.5 pr-4">Student ID</th>
                      <th className="py-2.5 pr-4">Check In (IST)</th>
                      <th className="py-2.5 pr-4">Check Out (IST)</th>
                      <th className="py-2.5 pr-4">Duration</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visitsQuery.data.data.map((v) => (
                      <tr key={v.visitId}>
                        <td className="py-3 pr-4 font-semibold text-ink">{v.memberName}</td>
                        <td className="py-3 pr-4 font-mono text-xs">{v.studentId}</td>
                        <td className="py-3 pr-4 tabular-nums text-xs text-ink">{v.checkIn}</td>
                        <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                          {v.checkOut || <StatusBadge tone="teal">Open Visit</StatusBadge>}
                        </td>
                        <td className="py-3 pr-4 tabular-nums text-xs">
                          {v.durationMinutes !== null ? `${v.durationMinutes} min` : '—'}
                        </td>
                        <td className="py-3 text-right">
                          {!v.checkOut ? (
                            <button
                              type="button"
                              disabled={checkOutMutation.isPending}
                              onClick={() => checkOutMutation.mutate(v.visitId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              Check Out
                            </button>
                          ) : (
                            <span className="text-xs text-muted">Closed</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={visitsQuery.data.meta} onPageChange={setPage} />
            </>
          )
        ) : null}
      </section>
    </div>
  );
}
