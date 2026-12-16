import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DoorOpen, LogIn, LogOut } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EntityPicker } from '../../components/ui/EntityPicker';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGet, apiGetPaginated, apiPost, ApiError, buildQuery } from '../../lib/api';
import type { DashboardAnalyticsDto, MemberDto, VisitDto } from '../../types/api';

export function VisitsPage() {
  const queryClient = useQueryClient();
  const [checkInMemberId, setCheckInMemberId] = useState('');
  const [filterMemberId, setFilterMemberId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [page, setPage] = useState(1);

  const invalidRange = Boolean(fromDate && toDate && fromDate > toDate);

  const visitsQuery = useQuery({
    queryKey: ['visits', { memberId: filterMemberId, fromDate, toDate, openOnly, page }],
    queryFn: () =>
      apiGetPaginated<VisitDto>(
        `/visits${buildQuery({
          memberId: filterMemberId || undefined,
          from: fromDate || undefined,
          to: toDate || undefined,
          openOnly: openOnly ? 'true' : undefined,
          page,
          limit: 15,
        })}`
      ),
    enabled: !invalidRange,
  });

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'visits-peak-summary'],
    queryFn: () => apiGet<DashboardAnalyticsDto>('/analytics/dashboard'),
  });

  const checkInMutation = useMutation({
    mutationFn: () => apiPost('/visits/check-in', { memberId: Number(checkInMemberId) }),
    onSuccess: () => {
      toast.success('Student checked in');
      setCheckInMemberId('');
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

  const topPeakHours = (analyticsQuery.data?.peakHours ?? [])
    .filter((h) => h.visitCount > 0)
    .slice()
    .sort((a, b) => b.visitCount - a.visitCount)
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library Visits"
        description="Record student check-ins and check-outs. Filter visit history by member, date range, or active open sessions."
      />

      {/* Top Row: Check-in Form + Peak Visiting Hours summary (if analytics returned data) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="pp-card p-5 lg:col-span-7">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4 text-ink" aria-hidden="true" />
            <h2 className="pp-section-title">Record Student Check-In</h2>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (checkInMemberId) checkInMutation.mutate();
            }}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              <EntityPicker<MemberDto>
                id="visit-checkin-member"
                label="Active Student Member"
                placeholder="Search & select student…"
                searchPlaceholder="Search name, email, or student ID…"
                value={checkInMemberId}
                allowClear
                queryKeyPrefix={['members', 'picker-checkin']}
                fetchPage={async ({ search: q, page: p }) => {
                  const res = await apiGetPaginated<MemberDto>(
                    `/members${buildQuery({ isActive: 'true', search: q, page: p, limit: 20 })}`
                  );
                  return {
                    items: res.data,
                    total: res.meta.total,
                    totalPages: res.meta.totalPages,
                  };
                }}
                mapItem={(m) => ({
                  id: String(m.memberId),
                  primary: m.fullName,
                  secondary: `${m.studentId ?? 'No ID'} · ${m.department || 'General'}`,
                  badge: m.openVisits > 0 ? 'Open Visit' : 'Ready',
                })}
                onSelect={(id) => setCheckInMemberId(id)}
              />
            </div>

            <button
              type="submit"
              disabled={!checkInMemberId || checkInMutation.isPending}
              className="pp-btn pp-btn-primary min-h-[42px] shrink-0"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {checkInMutation.isPending ? 'Checking In…' : 'Check In Student'}
            </button>
          </form>
        </section>

        <section className="pp-card flex flex-col justify-between p-5 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="pp-section-title">Peak Visiting Hours (IST)</h2>
            {analyticsQuery.data ? (
              <span className="text-xs font-semibold tabular-nums text-ink-secondary">
                {analyticsQuery.data.overview.visitsInRange} recent visits
              </span>
            ) : null}
          </div>

          {analyticsQuery.isLoading ? (
            <p className="mt-4 text-xs text-ink-secondary">Loading visit patterns…</p>
          ) : topPeakHours.length === 0 ? (
            <p className="mt-4 text-xs text-ink-secondary">
              No peak visiting hour statistics recorded for the current window.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-2">
              {topPeakHours.map((slot) => (
                <div
                  key={slot.hour}
                  className="rounded-lg border border-border bg-surface px-3 py-2"
                >
                  <p className="font-mono text-xs text-ink-secondary">{slot.label}</p>
                  <p className="mt-0.5 text-base font-bold tabular-nums text-ink">
                    {slot.visitCount} visit{slot.visitCount === 1 ? '' : 's'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Supported GET /visits Filters (memberId, from, to, openOnly) */}
      <section className="pp-card p-5">
        <div className="mb-4 grid gap-3 border-b border-border pb-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-4">
            <EntityPicker<MemberDto>
              id="visit-filter-member"
              label="Filter by Member"
              placeholder="All members"
              searchPlaceholder="Search member…"
              value={filterMemberId}
              allowClear
              queryKeyPrefix={['members', 'picker-visit-filter']}
              fetchPage={async ({ search: q, page: p }) => {
                const res = await apiGetPaginated<MemberDto>(
                  `/members${buildQuery({ search: q, page: p, limit: 20 })}`
                );
                return {
                  items: res.data,
                  total: res.meta.total,
                  totalPages: res.meta.totalPages,
                };
              }}
              mapItem={(m) => ({
                id: String(m.memberId),
                primary: m.fullName,
                secondary: m.studentId ?? m.email,
              })}
              onSelect={(id) => {
                setFilterMemberId(id);
                setPage(1);
              }}
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="visit-from" className="pp-label mb-1.5 block">
              From Date
            </label>
            <input
              id="visit-from"
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="pp-input"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="visit-to" className="pp-label mb-1.5 block">
              To Date
            </label>
            <input
              id="visit-to"
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="pp-input"
            />
          </div>

          <div className="flex items-center justify-between gap-2 md:col-span-2 md:flex-col md:items-stretch">
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => {
                  setOpenOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-border accent-accent"
              />
              Open only
            </label>
          </div>
        </div>

        {invalidRange ? (
          <ErrorState
            title="Invalid date range"
            message="The From date must be earlier than or equal to the To date."
          />
        ) : visitsQuery.isLoading ? (
          <LoadingState rows={5} />
        ) : visitsQuery.isError ? (
          <ErrorState
            message={
              visitsQuery.error instanceof Error ? visitsQuery.error.message : 'Failed to load visits'
            }
            onRetry={() => void visitsQuery.refetch()}
          />
        ) : !visitsQuery.data || visitsQuery.data.data.length === 0 ? (
          <EmptyState title="No visit records match your filter" />
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="min-w-full divide-y divide-border text-sm">
                <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Student ID</th>
                    <th className="px-4 py-3">Check-In Time</th>
                    <th className="px-4 py-3">Check-Out Time</th>
                    <th className="px-4 py-3">Duration</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-elevated">
                  {visitsQuery.data.data.map((visit) => (
                    <tr
                      key={visit.visitId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3.5 font-semibold text-ink">{visit.memberName}</td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary">
                        {visit.studentId ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-ink">
                        {new Date(visit.checkIn).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-ink-secondary">
                        {visit.checkOut ? new Date(visit.checkOut).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-xs tabular-nums text-ink">
                        {visit.durationMinutes !== null ? `${visit.durationMinutes} min` : 'Ongoing'}
                      </td>
                      <td className="px-4 py-3.5">
                        {visit.checkOut ? (
                          <StatusBadge tone="neutral">Completed</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Open</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {visit.checkOut ? (
                          <span className="text-xs text-ink-secondary">Closed</span>
                        ) : (
                          <button
                            type="button"
                            disabled={checkOutMutation.isPending}
                            onClick={() => checkOutMutation.mutate(visit.visitId)}
                            className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
                          >
                            <LogOut className="h-3 w-3" aria-hidden="true" />
                            Check Out
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <Pagination meta={visitsQuery.data.meta} onPageChange={setPage} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
