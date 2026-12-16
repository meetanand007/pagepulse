import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeftRight, RotateCcw, Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EntityPicker } from '../../components/ui/EntityPicker';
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

  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [selectedMember, setSelectedMember] = useState<MemberDto | null>(null);
  const [selectedCopyId, setSelectedCopyId] = useState<string>('');
  const [issueError, setIssueError] = useState<string | null>(null);

  const [returnTarget, setReturnTarget] = useState<LoanDto | null>(null);
  const [returnCondition, setReturnCondition] = useState<'available' | 'maintenance' | 'lost'>(
    'available'
  );
  const [renewTarget, setRenewTarget] = useState<LoanDto | null>(null);

  const loansQuery = useQuery({
    queryKey: ['loans', { status: statusFilter, search, page }],
    queryFn: () =>
      apiGetPaginated<LoanDto>(
        `/loans${buildQuery({ status: statusFilter, search, page, limit: 12 })}`
      ),
  });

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
        description="Transactional issue (14 days, max 3 active), return condition updates, and staff-only renewals (+7 days, max 2)."
      />

      {/* Issue Copy Card — uses searchable paginated EntityPickers to support large datasets */}
      <section className="pp-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-ink" aria-hidden="true" />
            <h2 className="pp-section-title">Issue Physical Copy</h2>
          </div>
          <span className="text-xs text-ink-secondary tabular-nums">
            Standard 14-day term · Due {issueDuePreview}
          </span>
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
            <EntityPicker<MemberDto>
              id="issue-member"
              label="Student Member"
              placeholder="Search & select student…"
              searchPlaceholder="Search name, email, or student ID…"
              value={selectedMemberId}
              allowClear
              queryKeyPrefix={['members', 'picker-circulation']}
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
                secondary: `${m.studentId ?? 'No ID'} · ${m.activeLoans}/3 loans`,
                badge: !m.isActive ? 'Inactive' : m.overdueLoans > 0 ? 'Overdue' : 'Eligible',
              })}
              onSelect={(id, item) => {
                setSelectedMemberId(id);
                setSelectedMember(item);
                setIssueError(null);
              }}
            />
          </div>

          <div className="md:col-span-4">
            <EntityPicker<CopyDto>
              id="issue-copy"
              label="Available Physical Copy"
              placeholder="Search & select available copy…"
              searchPlaceholder="Search accession #, title, or ISBN…"
              value={selectedCopyId}
              allowClear
              queryKeyPrefix={['copies', 'picker-available']}
              fetchPage={async ({ search: q, page: p }) => {
                const res = await apiGetPaginated<CopyDto>(
                  `/copies${buildQuery({ status: 'available', search: q, page: p, limit: 20 })}`
                );
                return {
                  items: res.data,
                  total: res.meta.total,
                  totalPages: res.meta.totalPages,
                };
              }}
              mapItem={(c) => ({
                id: String(c.copyId),
                primary: `${c.accessionNumber} — ${c.bookTitle}`,
                secondary: `ISBN ${c.isbn}`,
                badge: 'Available',
              })}
              onSelect={(id) => {
                setSelectedCopyId(id);
                setIssueError(null);
              }}
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={issueMutation.isPending || !selectedMemberId || !selectedCopyId}
              className="pp-btn pp-btn-primary w-full min-h-[42px]"
            >
              {issueMutation.isPending ? 'Issuing…' : `Confirm Issue (${issueDuePreview})`}
            </button>
          </div>
        </form>

        {memberEligibilityError ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-warning-border bg-warning-subtle px-3.5 py-2.5 text-xs font-medium text-warning">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{memberEligibilityError}</span>
          </div>
        ) : null}

        {issueError ? (
          <div
            role="alert"
            className="mt-3 flex items-center gap-2 rounded-lg border border-danger-border bg-danger-subtle px-3.5 py-2.5 text-xs font-medium text-danger"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{issueError}</span>
          </div>
        ) : null}
      </section>

      {/* Loans Table */}
      <section className="pp-card p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Loan status filter"
            className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1 sm:rounded-full"
          >
            {(['active', 'overdue', 'returned'] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStatusFilter(tab);
                    setPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors duration-fast ${
                    active
                      ? 'bg-accent text-accent-contrast'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {tab} Loans
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-72">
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
              placeholder="Search accession #, title, student..."
              aria-label="Search loans"
              className="pp-input pl-9"
            />
          </div>
        </div>

        {loansQuery.isLoading ? <LoadingState rows={5} /> : null}
        {loansQuery.isError ? (
          <ErrorState
            message={
              loansQuery.error instanceof Error ? loansQuery.error.message : 'Failed to load loans'
            }
            onRetry={() => void loansQuery.refetch()}
          />
        ) : null}

        {loansQuery.data ? (
          loansQuery.data.data.length === 0 ? (
            <EmptyState title={`No ${statusFilter} loans found`} />
          ) : (
            <>
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="min-w-full divide-y divide-border text-sm">
                  <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-3">Accession #</th>
                      <th className="px-4 py-3">Book Title</th>
                      <th className="px-4 py-3">Borrower</th>
                      <th className="whitespace-nowrap px-4 py-3">Issued</th>
                      <th className="whitespace-nowrap px-4 py-3">Due Date</th>
                      <th className="whitespace-nowrap px-4 py-3">Renewals</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface-elevated">
                    {loansQuery.data.data.map((loan) => {
                      const canRenew = !loan.returnedAt && !loan.isOverdue && loan.renewalCount < 2;
                      return (
                        <tr
                          key={loan.loanId}
                          className="transition-colors duration-fast hover:bg-surface-hover"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                            {loan.accessionNumber}
                          </td>
                          <td className="px-4 py-3 font-medium text-ink">{loan.title}</td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink">{loan.memberName}</p>
                            <p className="font-mono text-xs text-ink-secondary">
                              {loan.studentId ?? '—'}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-ink-secondary">
                            {loan.issueDate}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold tabular-nums text-ink">
                            {loan.dueDate}
                          </td>
                          <td className="px-4 py-3 text-xs tabular-nums text-ink-secondary">
                            {loan.renewalCount} / 2
                          </td>
                          <td className="px-4 py-3">
                            {loan.returnedAt ? (
                              <StatusBadge tone="neutral">Returned</StatusBadge>
                            ) : loan.isOverdue ? (
                              <StatusBadge tone="danger">Overdue {loan.daysOverdue}d</StatusBadge>
                            ) : (
                              <StatusBadge tone="success">Active</StatusBadge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {loan.returnedAt ? (
                              <span className="text-xs tabular-nums text-ink-secondary">
                                {new Date(loan.returnedAt).toLocaleDateString()}
                              </span>
                            ) : (
                              <div className="flex items-center justify-end gap-2">
                                {canRenew ? (
                                  <button
                                    type="button"
                                    onClick={() => setRenewTarget(loan)}
                                    className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
                                  >
                                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                    Renew
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReturnCondition('available');
                                    setReturnTarget(loan);
                                  }}
                                  className="pp-btn pp-btn-primary px-2.5 py-1 text-xs"
                                >
                                  Return
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="mt-4">
                <Pagination meta={loansQuery.data.meta} onPageChange={setPage} />
              </div>
            </>
          )
        ) : null}
      </section>

      {/* Return Loan Modal */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title={`Return Copy: ${returnTarget?.accessionNumber ?? ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            returnMutation.mutate();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-ink-secondary">
            Returning <strong className="text-ink">{returnTarget?.title}</strong> from{' '}
            <strong className="text-ink">{returnTarget?.memberName}</strong>.
          </p>

          <div>
            <label htmlFor="return-cond" className="pp-label mb-1.5 block">
              Copy Condition Upon Return
            </label>
            <select
              id="return-cond"
              value={returnCondition}
              onChange={(e) =>
                setReturnCondition(e.target.value as 'available' | 'maintenance' | 'lost')
              }
              className="pp-input"
            >
              <option value="available">Available — Return to shelf</option>
              <option value="maintenance">Maintenance — Needs binding / repair</option>
              <option value="lost">Lost — Reported missing / lost</option>
            </select>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setReturnTarget(null)}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={returnMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {returnMutation.isPending ? 'Processing…' : 'Confirm Return'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(renewTarget)}
        title="Renew Loan (+7 Days)?"
        message={`Extend "${renewTarget?.title}" (${renewTarget?.accessionNumber}) for ${renewTarget?.memberName}? New due date will be ${
          renewTarget ? addDaysYmd(renewTarget.dueDate, 7) : ''
        } (renewal ${(renewTarget?.renewalCount ?? 0) + 1} of 2).`}
        confirmLabel="Confirm Renewal"
        isPending={renewMutation.isPending}
        onClose={() => setRenewTarget(null)}
        onConfirm={() => {
          if (renewTarget) renewMutation.mutate(renewTarget.loanId);
        }}
      />
    </div>
  );
}
