import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, BookOpen, ClockAlert, DoorOpen, LogIn, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { apiGetPaginated, apiPost, ApiError } from '../../lib/api';
import type { BookDto, LoanDto, VisitDto } from '../../types/api';

function getBookMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'BK';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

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
              {checkInMutation.isPending ? 'Checking in…' : 'Check In to Library'}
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
          hint={overdueCount > 0 ? 'Please return promptly' : 'All items on time'}
          icon={ClockAlert}
          accent={overdueCount > 0 ? 'danger' : 'success'}
        />
        <StatCard
          label="Reading Room Status"
          value={openVisit ? 'Checked In' : 'Checked Out'}
          hint={
            openVisit
              ? `Since ${new Date(openVisit.checkIn).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Ready when you arrive'
          }
          icon={DoorOpen}
          accent="teal"
        />
      </div>

      {/* Active Loans */}
      <section className="pp-card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="pp-section-title">My Active Loans</h2>
            <p className="pp-supporting text-xs">
              Maximum 3 concurrent books · 14-day term · Ask library staff to renew.
            </p>
          </div>
          <Link
            to="/student/loans"
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
          >
            View all
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {activeLoansQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : activeLoansQuery.isError ? (
          <ErrorState
            message={
              activeLoansQuery.error instanceof Error
                ? activeLoansQuery.error.message
                : 'Failed to load loans'
            }
            onRetry={() => void activeLoansQuery.refetch()}
          />
        ) : activeLoans.length === 0 ? (
          <EmptyState
            title="You have no borrowed books right now"
            description="Browse the catalogue below and visit the circulation desk to borrow a copy."
            action={
              <Link to="/student/books" className="pp-btn pp-btn-primary">
                Browse Catalogue
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Book Title</th>
                  <th className="px-4 py-3">Accession #</th>
                  <th className="px-4 py-3">Issued</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-elevated">
                {activeLoans.map((loan) => (
                  <tr
                    key={loan.loanId}
                    className="transition-colors duration-fast hover:bg-surface-hover"
                  >
                    <td className="px-4 py-3 font-semibold text-ink">{loan.title}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                      {loan.accessionNumber}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-ink-secondary">
                      {loan.issueDate}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold tabular-nums text-ink">
                      {loan.dueDate}
                    </td>
                    <td className="px-4 py-3">
                      {loan.isOverdue ? (
                        <StatusBadge tone="danger">Overdue ({loan.daysOverdue}d)</StatusBadge>
                      ) : (
                        <StatusBadge tone="success">
                          {loan.daysRemaining ?? 0}d left
                        </StatusBadge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Available Books Quick Browse */}
      <section className="pp-card p-5">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="pp-section-title">Available in Catalogue</h2>
            <p className="pp-supporting text-xs">
              Titles with copies ready on the shelf right now.
            </p>
          </div>
          <Link
            to="/student/books"
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:underline"
          >
            Explore catalogue
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {booksQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : booksQuery.isError ? (
          <ErrorState
            message="Failed to load catalogue preview"
            onRetry={() => void booksQuery.refetch()}
          />
        ) : !booksQuery.data || booksQuery.data.data.length === 0 ? (
          <EmptyState title="No available titles loaded" />
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {booksQuery.data.data.map((book) => (
              <div
                key={book.bookId}
                className="flex items-start gap-3.5 rounded-lg border border-border bg-surface p-3.5 transition-colors duration-fast hover:bg-surface-hover"
              >
                <div
                  aria-hidden="true"
                  className="flex h-16 w-12 shrink-0 items-end rounded border border-border bg-surface-muted p-1.5"
                >
                  <span className="font-display text-xs font-bold text-ink">
                    {getBookMonogram(book.title)}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold text-ink">{book.title}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-secondary">{book.authors}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-medium text-ink-secondary">
                      {book.categoryName}
                    </span>
                    <StatusBadge tone={book.availableCopies > 0 ? 'success' : 'warning'}>
                      {book.availableCopies > 0
                        ? `${book.availableCopies} available`
                        : 'Out of stock'}
                    </StatusBadge>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
