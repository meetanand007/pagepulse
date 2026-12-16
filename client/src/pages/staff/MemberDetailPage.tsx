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

  const quotaPct = Math.min(100, Math.round((m.activeLoans / 3) * 100));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-ink-secondary">
        <Link to="/staff/members" className="inline-flex items-center gap-1 font-medium hover:text-ink">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Members
        </Link>
      </div>

      <PageHeader
        title={m.fullName}
        description={`${m.studentId ?? '—'} · ${m.department || 'No department'} · ${m.email}`}
      />

      <div className="pp-card grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="pp-label">Account Status</p>
          <div className="mt-2">
            {m.isActive ? (
              <StatusBadge tone="success">Active</StatusBadge>
            ) : (
              <StatusBadge tone="neutral">Inactive</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="pp-label">Active Loan Quota</p>
          <p className="mt-1.5 text-sm font-bold tabular-nums text-ink">
            {m.activeLoans} / 3 ({m.remainingLoanQuota} remaining)
          </p>
          <div className="mt-2 h-1.5 w-full max-w-[160px] overflow-hidden rounded-full bg-surface-muted">
            <div
              className={`h-full rounded-full ${m.activeLoans >= 3 ? 'bg-warning' : 'bg-accent'}`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
        <div>
          <p className="pp-label">Overdue Loans</p>
          <div className="mt-2">
            {m.overdueLoans > 0 ? (
              <StatusBadge tone="danger">{m.overdueLoans} Overdue</StatusBadge>
            ) : (
              <StatusBadge tone="success">None</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="pp-label">Total Activity</p>
          <p className="mt-1.5 text-sm font-semibold tabular-nums text-ink">
            {m.totalVisits} visits · {m.totalLoans} loans
          </p>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {m.openVisits > 0 ? `${m.openVisits} open visit` : 'No active visit'}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="pp-card p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="pp-section-title">Loan History</h2>
            <span className="text-xs text-ink-secondary">Latest 20 loans</span>
          </div>
          {loansQuery.isLoading ? <LoadingState rows={3} /> : null}
          {loansQuery.isError ? (
            <ErrorState
              message="Failed to load loan history"
              onRetry={() => void loansQuery.refetch()}
            />
          ) : null}
          {loansQuery.data?.data.length === 0 ? (
            <EmptyState title="No loan history" />
          ) : (
            <ul className="divide-y divide-border">
              {loansQuery.data?.data.map((loan) => (
                <li key={loan.loanId} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{loan.title}</p>
                    <p className="mt-0.5 text-xs tabular-nums text-ink-secondary">
                      Copy {loan.accessionNumber} · Issued {loan.issueDate} · Due {loan.dueDate}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {loan.returnedAt ? (
                      <StatusBadge tone="neutral">Returned</StatusBadge>
                    ) : loan.isOverdue ? (
                      <StatusBadge tone="danger">Overdue {loan.daysOverdue}d</StatusBadge>
                    ) : (
                      <StatusBadge tone="success">Active</StatusBadge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="pp-card p-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <h2 className="pp-section-title">Visit History</h2>
            <span className="text-xs text-ink-secondary">Latest 20 visits</span>
          </div>
          {visitsQuery.isLoading ? <LoadingState rows={3} /> : null}
          {visitsQuery.isError ? (
            <ErrorState
              message="Failed to load visit history"
              onRetry={() => void visitsQuery.refetch()}
            />
          ) : null}
          {visitsQuery.data?.data.length === 0 ? (
            <EmptyState title="No visit records" />
          ) : (
            <ul className="divide-y divide-border">
              {visitsQuery.data?.data.map((visit) => (
                <li
                  key={visit.visitId}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-medium tabular-nums text-ink">
                      In: {new Date(visit.checkIn).toLocaleString()}
                    </p>
                    <p className="mt-0.5 text-xs tabular-nums text-ink-secondary">
                      {visit.checkOut
                        ? `Out: ${new Date(visit.checkOut).toLocaleString()} (${visit.durationMinutes ?? 0} min)`
                        : 'Session currently open'}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {visit.checkOut ? (
                      <StatusBadge tone="neutral">Completed</StatusBadge>
                    ) : (
                      <StatusBadge tone="success">Open</StatusBadge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
