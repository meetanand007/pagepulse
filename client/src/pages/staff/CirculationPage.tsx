import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeftRight, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGetPaginated, apiPost, ApiError, buildQuery } from '../../lib/api';
import { addDaysYmd, todayKolkataYmd } from '../../lib/date';
import type { CopyDto, LoanDto, MemberDto } from '../../types/api';

export function CirculationPage({
  defaultStatus = 'active',
}: {
  defaultStatus?: 'active' | 'overdue' | 'returned';
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'active' | 'overdue' | 'returned'>(defaultStatus);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selectedMemberId, setSelectedMemberId] = useState<number | ''>('');
  const [selectedCopyId, setSelectedCopyId] = useState<number | ''>('');
  const [issueError, setIssueError] = useState<string | null>(null);

  const [returnTarget, setReturnTarget] = useState<LoanDto | null>(null);
  const [returnCondition, setReturnCondition] = useState<'available' | 'maintenance' | 'lost'>('available');
  const [renewTarget, setRenewTarget] = useState<LoanDto | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members', 'for-issue'],
    queryFn: () => apiGetPaginated<MemberDto>('/members?page=1&limit=100'),
  });

  const copiesQuery = useQuery({
    queryKey: ['copies', 'available-for-issue'],
    queryFn: () => apiGetPaginated<CopyDto>('/copies?status=available&page=1&limit=100'),
  });

  const loansQuery = useQuery({
    queryKey: ['loans', { status: statusFilter, search, page }],
    queryFn: () =>
      apiGetPaginated<LoanDto>(
        `/loans${buildQuery({ status: statusFilter, search, page, limit: 12 })}`
      ),
  });

  const selectedMember = membersQuery.data?.data.find((m) => m.memberId === selectedMemberId);
  const issueDuePreview = addDaysYmd(todayKolkataYmd(), 14);

  const memberEligibilityError = selectedMember
    ? !selectedMember.isActive
      ? 'Inactive account: cannot borrow until reactivated.'
      : selectedMember.overdueLoans > 0
        ? `Blocked: ${selectedMember.overdueLoans} overdue loan(s) must be returned first.`
        : selectedMember.activeLoans >= 3
          ? 'Blocked: maximum 3 active loans reached.'
          : null
    : null;

  const invalidateCirculation = () => {
    void queryClient.invalidateQueries({ queryKey: ['loans'] });
    void queryClient.invalidateQueries({ queryKey: ['copies'] });
    void queryClient.invalidateQueries({ queryKey: ['members'] });
    void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    void queryClient.invalidateQueries({ queryKey: ['reports'] });
  };

  const issueMutation = useMutation({
    mutationFn: () =>
      apiPost<{ loan: LoanDto }>('/loans', {
        memberId: Number(selectedMemberId),
        copyId: Number(selectedCopyId),
      }),
    onSuccess: (res) => {
      setIssueError(null);
      toast.success(`Issued ${res.loan.accessionNumber} (due ${res.loan.dueDate})`);
      setSelectedCopyId('');
      invalidateCirculation();
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Unable to issue copy';
      setIssueError(msg);
      toast.error(msg);
    },
  });

  const returnMutation = useMutation({
    mutationFn: () =>
      apiPost<{ loan: LoanDto }>(`/loans/${returnTarget?.loanId}/return`, {
        condition: returnCondition,
      }),
    onSuccess: (res) => {
      toast.success(`Returned ${res.loan.accessionNumber} as ${returnCondition}`);
      setReturnTarget(null);
      setReturnCondition('available');
      invalidateCirculation();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to return loan');
    },
  });

  const renewMutation = useMutation({
    mutationFn: (loanId: number) => apiPost<{ loan: LoanDto }>(`/loans/${loanId}/renew`),
    onSuccess: (res) => {
      toast.success(`Renewed ${res.loan.accessionNumber} — new due date ${res.loan.dueDate}`);
      setRenewTarget(null);
      invalidateCirculation();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to renew loan');
      setRenewTarget(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Circulation Desk"
        description="Transactional issue (14 days, max 3 active), return, and staff-only renewals (+7 days, max 2)."
      />

      {/* Issue Copy Card */}
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <ArrowLeftRight className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Issue Physical Copy</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setIssueError(null);
            if (!selectedMemberId || !selectedCopyId) {
              setIssueError('Select both an active student and an available physical copy.');
              return;
            }
            issueMutation.mutate();
          }}
          className="mt-4 grid gap-4 md:grid-cols-12 md:items-end"
        >
          <div className="md:col-span-5">
            <label htmlFor="issue-member" className="block text-xs font-medium text-ink">
              Student Member
            </label>
            <select
              id="issue-member"
              value={selectedMemberId}
              onChange={(e) => {
                setSelectedMemberId(e.target.value ? Number(e.target.value) : '');
                setIssueError(null);
              }}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="">Select student...</option>
              {membersQuery.data?.data.map((m) => (
                <option key={m.memberId} value={m.memberId}>
                  {m.fullName} ({m.studentId}) · {m.activeLoans}/3 loans
                  {!m.isActive ? ' [Inactive]' : m.overdueLoans > 0 ? ' [Overdue]' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="issue-copy" className="block text-xs font-medium text-ink">
              Available Physical Copy
            </label>
            <select
              id="issue-copy"
              value={selectedCopyId}
              onChange={(e) => {
                setSelectedCopyId(e.target.value ? Number(e.target.value) : '');
                setIssueError(null);
              }}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="">Select available copy...</option>
              {copiesQuery.data?.data.map((c) => (
                <option key={c.copyId} value={c.copyId}>
                  {c.accessionNumber} — {c.bookTitle}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={issueMutation.isPending || !selectedMemberId || !selectedCopyId}
              className="w-full rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {issueMutation.isPending ? 'Issuing...' : `Confirm Issue (Due ${issueDuePreview})`}
            </button>
          </div>
        </form>

        {memberEligibilityError ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-warning-soft px-3.5 py-2 text-xs font-medium text-warning">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {memberEligibilityError}
          </div>
        ) : null}

        {issueError ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2 text-xs font-medium text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            {issueError}
          </div>
        ) : null}
      </section>

      {/* Loans Table */}
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {(['active', 'overdue', 'returned'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  statusFilter === tab
                    ? 'bg-brand text-white'
                    : 'bg-slate-100 text-muted hover:bg-slate-200 hover:text-ink'
                }`}
              >
                {tab} Loans
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search accession #, title, student..."
            className="w-full rounded-lg border border-line px-3 py-1.5 text-sm sm:w-64"
          />
        </div>

        {loansQuery.isLoading ? <LoadingState rows={5} /> : null}
        {loansQuery.isError ? (
          <ErrorState
            message={loansQuery.error instanceof Error ? loansQuery.error.message : 'Failed to load loans'}
            onRetry={() => void loansQuery.refetch()}
          />
        ) : null}

        {loansQuery.data ? (
          loansQuery.data.data.length === 0 ? (
            <EmptyState title={`No ${statusFilter} loans found`} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase text-muted">
                      <th className="py-2.5 pr-4">Accession #</th>
                      <th className="py-2.5 pr-4">Book Title</th>
                      <th className="py-2.5 pr-4">Borrower</th>
                      <th className="py-2.5 pr-4">Issued</th>
                      <th className="py-2.5 pr-4">Due Date</th>
                      <th className="py-2.5 pr-4">Renewals</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {loansQuery.data.data.map((loan) => {
                      const canRenew =
                        !loan.returnedAt && !loan.isOverdue && loan.renewalCount < 2;
                      return (
                        <tr key={loan.loanId} className="hover:bg-slate-50/70">
                          <td className="py-3 pr-4 font-mono text-xs font-semibold text-ink">
                            {loan.accessionNumber}
                          </td>
                          <td className="py-3 pr-4 font-medium text-ink">{loan.title}</td>
                          <td className="py-3 pr-4 text-xs">
                            <span className="font-medium text-ink">{loan.memberName}</span>
                            <span className="block text-muted">{loan.studentId}</span>
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                            {loan.issueDate}
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-xs font-medium text-ink">
                            {loan.dueDate}
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                            {loan.renewalCount} / 2
                          </td>
                          <td className="py-3 pr-4">
                            {loan.returnedAt ? (
                              <StatusBadge tone="neutral">Returned</StatusBadge>
                            ) : loan.isOverdue ? (
                              <StatusBadge tone="danger">
                                Overdue {loan.daysOverdue}d
                              </StatusBadge>
                            ) : (
                              <StatusBadge tone="success">On Time</StatusBadge>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            {!loan.returnedAt ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!canRenew || renewMutation.isPending}
                                  title={
                                    loan.isOverdue
                                      ? 'Overdue loans cannot be renewed'
                                      : loan.renewalCount >= 2
                                        ? 'Maximum 2 renewals reached'
                                        : 'Extend due date by 7 days'
                                  }
                                  onClick={() => setRenewTarget(loan)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Renew +7d
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnCondition('available');
                                    setReturnTarget(loan);
                                  }}
                                  className="rounded-lg bg-teal px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
                                >
                                  Return
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-muted">
                                {loan.returnedAt.slice(0, 10)}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination meta={loansQuery.data.meta} onPageChange={setPage} />
            </>
          )
        ) : null}
      </section>

      {/* Return Modal */}
      <Modal
        open={Boolean(returnTarget)}
        title={`Return Copy ${returnTarget?.accessionNumber ?? ''}`}
        onClose={() => setReturnTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Returning <strong className="text-ink">{returnTarget?.title}</strong> borrowed by{' '}
            <strong className="text-ink">{returnTarget?.memberName}</strong>.
          </p>
          <div>
            <label className="block text-xs font-medium text-ink">Returned Copy Condition</label>
            <select
              value={returnCondition}
              onChange={(e) =>
                setReturnCondition(e.target.value as 'available' | 'maintenance' | 'lost')
              }
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="available">Available (ready for next borrower)</option>
              <option value="maintenance">Maintenance (needs repair)</option>
              <option value="lost">Lost</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={returnMutation.isPending}
              onClick={() => returnMutation.mutate()}
              className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {returnMutation.isPending ? 'Returning...' : 'Confirm Return'}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(renewTarget)}
        title="Renew Loan (+7 Days)?"
        message={
          renewTarget
            ? `Extend due date for "${renewTarget.title}" (${renewTarget.accessionNumber}) from ${renewTarget.dueDate} to ${addDaysYmd(renewTarget.dueDate, 7)}? (Renewal ${renewTarget.renewalCount + 1} of 2)`
            : ''
        }
        confirmLabel="Confirm Renewal"
        isPending={renewMutation.isPending}
        onConfirm={() => renewTarget && renewMutation.mutate(renewTarget.loanId)}
        onClose={() => setRenewTarget(null)}
      />
    </div>
  );
}
