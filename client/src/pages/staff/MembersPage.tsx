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
    <div className="space-y-5">
      <PageHeader
        title="Student Members"
        description="Search student directory, inspect borrowing quotas (max 3 active), and toggle membership status."
      />

      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, student ID, or email..."
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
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
          className="rounded-lg border border-line px-3 py-2 text-sm"
        />
        <select
          aria-label="Filter active status"
          value={isActive}
          onChange={(e) => {
            setIsActive(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </div>

      {membersQuery.isLoading ? <LoadingState rows={5} /> : null}
      {membersQuery.isError ? (
        <ErrorState
          message={
            membersQuery.error instanceof Error ? membersQuery.error.message : 'Failed to load members'
          }
          onRetry={() => void membersQuery.refetch()}
        />
      ) : null}

      {membersQuery.data ? (
        membersQuery.data.data.length === 0 ? (
          <EmptyState title="No matching members" />
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
                    <th className="py-3 pr-4">Student</th>
                    <th className="py-3 pr-4">Student ID</th>
                    <th className="py-3 pr-4">Department</th>
                    <th className="py-3 pr-4">Active Loans</th>
                    <th className="py-3 pr-4">Overdue</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {membersQuery.data.data.map((m) => (
                    <tr key={m.memberId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <Link
                          to={`/staff/members/${m.memberId}`}
                          className="font-semibold text-ink hover:text-brand"
                        >
                          {m.fullName}
                        </Link>
                        <p className="text-xs text-muted">{m.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-ink">{m.studentId}</td>
                      <td className="py-3 pr-4 text-xs text-muted">{m.department || '—'}</td>
                      <td className="py-3 pr-4 tabular-nums text-xs font-semibold text-ink">
                        {m.activeLoans} / 3
                      </td>
                      <td className="py-3 pr-4">
                        {m.overdueLoans > 0 ? (
                          <StatusBadge tone="danger">{m.overdueLoans} Overdue</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">0</StatusBadge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {m.isActive ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Inactive</StatusBadge>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/staff/members/${m.memberId}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </Link>
                          <button
                            type="button"
                            onClick={() => setToggleTarget(m)}
                            className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                          >
                            {m.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={membersQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Student?' : 'Activate Student?'}
        message={
          toggleTarget?.isActive
            ? `Deactivate ${toggleTarget.fullName}? Historical loans and visits remain preserved, and future borrowing/login will be blocked.`
            : `Reactivate ${toggleTarget?.fullName}'s library access?`
        }
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.isActive)}
        isPending={statusMutation.isPending}
        onConfirm={() => toggleTarget && statusMutation.mutate(toggleTarget)}
        onClose={() => setToggleTarget(null)}
      />
    </div>
  );
}
