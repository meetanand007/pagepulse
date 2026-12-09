import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, ClockAlert, DoorOpen, LogIn, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { apiGetPaginated, apiPost, ApiError } from '../../lib/api';
import type { BookDto, LoanDto, VisitDto } from '../../types/api';

export function StudentDashboardPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const activeLoansQuery = useQuery({
    queryKey: ['my-loans', 'active'],
    queryFn: () => apiGetPaginated<LoanDto>('/loans/me?status=active&page=1&limit=20'),
  });

  const visitsQuery = useQuery({
    queryKey: ['my-visits', 'recent'],
    queryFn: () => apiGetPaginated<VisitDto>('/visits/me?page=1&limit=5'),
  });

  const booksQuery = useQuery({
    queryKey: ['books', 'student-preview'],
    queryFn: () => apiGetPaginated<BookDto>('/books?availability=available&page=1&limit=6'),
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

  const activeLoans = activeLoansQuery.data?.data ?? [];
  const overdueCount = activeLoans.filter((l) => l.isOverdue).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.fullName ?? 'Student'}`}
        description={`${user?.studentId ?? ''} · ${user?.department ?? 'Library Member'}`}
        actions={
          openVisit ? (
            <button
              type="button"
              disabled={checkOutMutation.isPending}
              onClick={() => checkOutMutation.mutate(openVisit.visitId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              {checkOutMutation.isPending ? 'Checking out...' : 'Check Out Now'}
            </button>
          ) : (
            <button
              type="button"
              disabled={checkInMutation.isPending}
              onClick={() => checkInMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {checkInMutation.isPending ? 'Checking in...' : 'Check In to Library'}
            </button>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Active Loans"
          value={`${activeLoans.length} / 3`}
          hint={`${Math.max(0, 3 - activeLoans.length)} borrowing slot(s) remaining`}
          icon={BookOpen}
          accent="brand"
        />
        <StatCard
          label="Overdue Items"
          value={overdueCount}
          hint={overdueCount > 0 ? 'Return overdue items to borrow again' : 'All loans on time'}
          icon={ClockAlert}
          accent={overdueCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          label="Library Visit Status"
          value={openVisit ? 'Checked In' : 'Not Checked In'}
          hint={openVisit ? `Since ${openVisit.checkIn}` : 'Check in when visiting the library'}
          icon={DoorOpen}
          accent={openVisit ? 'teal' : 'default'}
        />
      </div>

      {/* My Active Loans */}
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">My Active Loans</h2>
            <p className="text-xs text-muted">
              Need an extension? Ask a librarian at the circulation desk (up to 2 renewals of 7
              days).
            </p>
          </div>
          <Link to="/student/history" className="text-xs font-semibold text-brand hover:underline">
            Full History
          </Link>
        </div>

        {activeLoansQuery.isLoading ? <LoadingState rows={3} /> : null}
        {activeLoansQuery.isError ? (
          <ErrorState
            message={
              activeLoansQuery.error instanceof Error
                ? activeLoansQuery.error.message
                : 'Failed to load loans'
            }
            onRetry={() => void activeLoansQuery.refetch()}
          />
        ) : null}

        {activeLoansQuery.data && activeLoans.length === 0 ? (
          <EmptyState
            title="No active loans"
            description="Browse the library catalogue to find available titles."
          />
        ) : null}

        {activeLoans.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-2.5 pr-4">Book Title</th>
                  <th className="py-2.5 pr-4">Accession #</th>
                  <th className="py-2.5 pr-4">Due Date</th>
                  <th className="py-2.5 pr-4">Renewals</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {activeLoans.map((loan) => (
                  <tr key={loan.loanId}>
                    <td className="py-3 pr-4 font-semibold text-ink">{loan.title}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{loan.accessionNumber}</td>
                    <td className="py-3 pr-4 tabular-nums text-xs">{loan.dueDate}</td>
                    <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                      {loan.renewalCount} / 2
                    </td>
                    <td className="py-3">
                      {loan.isOverdue ? (
                        <StatusBadge tone="danger">Overdue {loan.daysOverdue}d</StatusBadge>
                      ) : (
                        <StatusBadge tone="success">
                          {loan.daysRemaining !== null ? `${loan.daysRemaining}d left` : 'On time'}
                        </StatusBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      {/* Available Catalogue Quick Grid */}
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Available in Catalogue</h2>
            <p className="text-xs text-muted">Currently borrowable titles at the circulation desk</p>
          </div>
          <Link to="/student/books" className="text-xs font-semibold text-brand hover:underline">
            Browse All Books
          </Link>
        </div>

        {booksQuery.isLoading ? <LoadingState rows={3} /> : null}
        {booksQuery.data ? (
          booksQuery.data.data.length === 0 ? (
            <EmptyState title="No available books found" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {booksQuery.data.data.map((book) => (
                <div
                  key={book.bookId}
                  className="flex flex-col justify-between rounded-xl border border-line p-4"
                >
                  <div>
                    <StatusBadge tone="info">{book.categoryName}</StatusBadge>
                    <h3 className="mt-2 font-semibold text-ink">{book.title}</h3>
                    <p className="mt-0.5 text-xs text-muted">{book.authors}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                    <span className="font-semibold text-success">
                      {book.availableCopies} of {book.totalCopies} available
                    </span>
                    <span className="font-mono text-muted">{book.isbn}</span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : null}
      </section>
    </div>
  );
}
