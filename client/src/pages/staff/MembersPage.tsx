import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, apiPatch, ApiError, buildQuery } from '../../lib/api';
import type { MemberDto } from '../../types/api';

export function MembersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [isActive, setIsActive] = useState('');
  const [page, setPage] = useState(1);
  const [toggleTarget, setToggleTarget] = useState<MemberDto | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members', { search, department, isActive, page }],
    queryFn: () =>
      apiGetPaginated<MemberDto>(
        `/members${buildQuery({ search, department, isActive, page, limit: 15 })}`
      ),
  });

  const statusMutation = useMutation({
    mutationFn: (member: MemberDto) =>
      apiPatch(`/members/${member.memberId}/status`, { isActive: !member.isActive }),
    onSuccess: (_res, member) => {
      toast.success(member.isActive ? 'Member deactivated' : 'Member activated');
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update member status');
      setToggleTarget(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Members"
        description="Search the student directory, monitor active borrowing quotas (max 3 active loans), and manage membership status."
      />

      <div className="pp-card grid gap-3 p-4 sm:grid-cols-4">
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
            placeholder="Search name, student ID, or email..."
            aria-label="Search members"
            className="pp-input pl-9"
          />
        </div>
        <input
          type="text"
          value={department}
          onChange={(e) => {
            setDepartment(e.target.value);
            setPage(1);
          }}
          placeholder="Filter department..."
          aria-label="Filter by department"
          className="pp-input"
        />
        <select
          aria-label="Filter active status"
          value={isActive}
          onChange={(e) => {
            setIsActive(e.target.value);
            setPage(1);
          }}
          className="pp-input"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </div>

      {membersQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : membersQuery.isError ? (
        <ErrorState
          message={
            membersQuery.error instanceof Error ? membersQuery.error.message : 'Failed to load members'
          }
          onRetry={() => void membersQuery.refetch()}
        />
      ) : !membersQuery.data || membersQuery.data.data.length === 0 ? (
        <EmptyState
          title="No members match your filters"
          description="Try clearing search terms, department filters, or status filters."
        />
      ) : (
        <div className="pp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Student ID &amp; Dept</th>
                  <th className="px-4 py-3">Loan Quota</th>
                  <th className="px-4 py-3">Overdue</th>
                  <th className="px-4 py-3 text-right">Visits</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-elevated">
                {membersQuery.data.data.map((m) => {
                  const pct = Math.min(100, Math.round((m.activeLoans / 3) * 100));
                  return (
                    <tr
                      key={m.memberId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/staff/members/${m.memberId}`}
                          className="font-semibold text-ink hover:underline"
                        >
                          {m.fullName}
                        </Link>
                        <p className="text-xs text-ink-secondary">{m.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-ink">
                          {m.studentId ?? '—'}
                        </p>
                        <p className="text-xs text-ink-secondary">{m.department || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="w-28 space-y-1">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-semibold text-ink">{m.activeLoans} / 3</span>
                            <span className="text-ink-secondary">{m.remainingLoanQuota} left</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className={`h-full rounded-full ${
                                m.activeLoans >= 3 ? 'bg-warning' : 'bg-accent'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums">
                        {m.overdueLoans > 0 ? (
                          <StatusBadge tone="danger">{m.overdueLoans} Overdue</StatusBadge>
                        ) : (
                          <span className="text-xs text-ink-secondary">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">
                        {m.totalVisits}
                      </td>
                      <td className="px-4 py-3.5">
                        {m.isActive ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Inactive</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/staff/members/${m.memberId}`}
                            className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Inspect
                          </Link>
                          <button
                            type="button"
                            onClick={() => setToggleTarget(m)}
                            className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
                          >
                            {m.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3">
            <Pagination meta={membersQuery.data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Member?' : 'Activate Member?'}
        message={
          toggleTarget?.isActive
            ? `Suspend borrowing and check-in privileges for ${toggleTarget.fullName}?`
            : `Restore borrowing and check-in access for ${toggleTarget?.fullName}?`
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.isActive)}
        isPending={statusMutation.isPending}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) statusMutation.mutate(toggleTarget);
        }}
      />
    </div>
  );
}
