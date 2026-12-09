import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGet, apiGetPaginated } from '../../lib/api';
import type { LoanDto, MemberDto, VisitDto } from '../../types/api';

export function MemberDetailPage() {
  const { id } = useParams();
  const memberId = Number(id);

  const memberQuery = useQuery({
    queryKey: ['member', memberId],
    queryFn: () => apiGet<{ member: MemberDto }>(`/members/${memberId}`),
    enabled: Number.isInteger(memberId) && memberId > 0,
  });

  const loansQuery = useQuery({
    queryKey: ['member-loans', memberId],
    queryFn: () => apiGetPaginated<LoanDto>(`/members/${memberId}/loans?page=1&limit=20`),
    enabled: Number.isInteger(memberId) && memberId > 0,
  });

  const visitsQuery = useQuery({
    queryKey: ['member-visits', memberId],
    queryFn: () => apiGetPaginated<VisitDto>(`/members/${memberId}/visits?page=1&limit=20`),
    enabled: Number.isInteger(memberId) && memberId > 0,
  });

  if (memberQuery.isLoading) return <LoadingState rows={5} />;
  if (memberQuery.isError) {
    return (
      <ErrorState
        message={memberQuery.error instanceof Error ? memberQuery.error.message : 'Member not found'}
        onRetry={() => void memberQuery.refetch()}
      />
    );
  }

  const m = memberQuery.data?.member;
  if (!m) return <EmptyState title="Member not found" />;

  return (
    <div className="space-y-6">
      <Link to="/staff/members" className="inline-flex items-center gap-1 text-xs text-muted hover:text-brand">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Members
      </Link>

      <PageHeader
        title={m.fullName}
        description={`${m.studentId ?? '—'} · ${m.department || 'No department'} · ${m.email}`}
      />

      <div className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-4">
        <div>
          <p className="text-xs text-muted">Account Status</p>
          <div className="mt-1">
            {m.isActive ? (
              <StatusBadge tone="success">Active</StatusBadge>
            ) : (
              <StatusBadge tone="neutral">Inactive</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs text-muted">Active Loan Quota</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-ink">
            {m.activeLoans} / 3 ({m.remainingLoanQuota} remaining)
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Overdue Loans</p>
          <div className="mt-1">
            {m.overdueLoans > 0 ? (
              <StatusBadge tone="danger">{m.overdueLoans} Overdue</StatusBadge>
            ) : (
              <StatusBadge tone="success">None</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs text-muted">Total Visits / Loans</p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
            {m.totalVisits} visits · {m.totalLoans} loans
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">Loan History</h2>
          {loansQuery.isLoading ? <LoadingState rows={3} /> : null}
          {loansQuery.data && loansQuery.data.data.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="No loans recorded" />
            </div>
          ) : null}
          {loansQuery.data && loansQuery.data.data.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2 pr-3">Title</th>
                    <th className="py-2 pr-3">Accession</th>
                    <th className="py-2 pr-3">Due</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {loansQuery.data.data.map((loan) => (
                    <tr key={loan.loanId}>
                      <td className="py-2 pr-3 font-medium text-ink">{loan.title}</td>
                      <td className="py-2 pr-3 font-mono">{loan.accessionNumber}</td>
                      <td className="py-2 pr-3 tabular-nums">{loan.dueDate}</td>
                      <td className="py-2">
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
          ) : null}
        </section>

        <section className="rounded-xl border border-line bg-surface p-5">
          <h2 className="text-base font-bold text-ink">Visit History</h2>
          {visitsQuery.isLoading ? <LoadingState rows={3} /> : null}
          {visitsQuery.data && visitsQuery.data.data.length === 0 ? (
            <div className="mt-3">
              <EmptyState title="No visits recorded" />
            </div>
          ) : null}
          {visitsQuery.data && visitsQuery.data.data.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line uppercase text-muted">
                    <th className="py-2 pr-3">Check In</th>
                    <th className="py-2 pr-3">Check Out</th>
                    <th className="py-2">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visitsQuery.data.data.map((v) => (
                    <tr key={v.visitId}>
                      <td className="py-2 pr-3 tabular-nums text-ink">{v.checkIn}</td>
                      <td className="py-2 pr-3 tabular-nums text-muted">
                        {v.checkOut || <StatusBadge tone="teal">Open</StatusBadge>}
                      </td>
                      <td className="py-2 tabular-nums">
                        {v.durationMinutes !== null ? `${v.durationMinutes} min` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
