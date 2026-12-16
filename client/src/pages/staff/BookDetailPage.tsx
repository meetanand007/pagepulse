import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, ArrowLeft, Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGet, apiPatch, apiPost, ApiError } from '../../lib/api';
import type { BookDto, CopyDto, CopyStatus } from '../../types/api';

const addCopySchema = z.object({
  accessionNumber: z.string().trim().min(2, 'Accession number is required').max(50),
  status: z.enum(['available', 'maintenance']).default('available'),
});

type AddCopyValues = z.infer<typeof addCopySchema>;

export function BookDetailPage() {
  const { id } = useParams();
  const bookId = Number(id);
  const queryClient = useQueryClient();
  const [addCopyOpen, setAddCopyOpen] = useState(false);
  const [archiveConfirm, setArchiveConfirm] = useState(false);

  const bookQuery = useQuery({
    queryKey: ['book', bookId],
    queryFn: () => apiGet<{ book: BookDto }>(`/books/${bookId}`),
    enabled: Number.isInteger(bookId) && bookId > 0,
  });

  const copiesQuery = useQuery({
    queryKey: ['book-copies', bookId],
    queryFn: () => apiGet<CopyDto[]>(`/books/${bookId}/copies`),
    enabled: Number.isInteger(bookId) && bookId > 0,
  });

  const form = useForm<AddCopyValues>({
    resolver: zodResolver(addCopySchema),
    defaultValues: { accessionNumber: '', status: 'available' },
  });

  const addCopyMutation = useMutation({
    mutationFn: (vals: AddCopyValues) => apiPost(`/books/${bookId}/copies`, vals),
    onSuccess: () => {
      toast.success('Physical copy added');
      form.reset({ accessionNumber: '', status: 'available' });
      setAddCopyOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['book', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['book-copies', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to add copy');
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      copyId,
      status,
    }: {
      copyId: number;
      status: 'available' | 'maintenance' | 'lost';
    }) => apiPatch(`/copies/${copyId}/status`, { status }),
    onSuccess: () => {
      toast.success('Copy status updated');
      void queryClient.invalidateQueries({ queryKey: ['book', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['book-copies', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update copy status');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (isArchived: boolean) => apiPatch(`/books/${bookId}/archive`, { isArchived }),
    onSuccess: (_res, isArchived) => {
      toast.success(isArchived ? 'Book archived' : 'Book restored');
      setArchiveConfirm(false);
      void queryClient.invalidateQueries({ queryKey: ['book', bookId] });
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update archive state');
    },
  });

  if (bookQuery.isLoading) return <LoadingState rows={5} />;
  if (bookQuery.isError) {
    return (
      <ErrorState
        message={bookQuery.error instanceof Error ? bookQuery.error.message : 'Book not found'}
        onRetry={() => void bookQuery.refetch()}
      />
    );
  }

  const book = bookQuery.data?.book;
  if (!book) return <EmptyState title="Book not found" />;

  const statusTone = (status: CopyStatus) => {
    switch (status) {
      case 'available':
        return 'success';
      case 'issued':
        return 'info';
      case 'maintenance':
        return 'warning';
      case 'lost':
        return 'danger';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-xs text-ink-secondary">
        <Link
          to="/staff/books"
          className="inline-flex items-center gap-1 font-medium hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Catalogue
        </Link>
      </div>

      <PageHeader
        title={book.title}
        description={`ISBN ${book.isbn} · ${book.categoryName} · ${book.authors}`}
        actions={
          <>
            <button
              type="button"
              onClick={() => setArchiveConfirm(true)}
              className="pp-btn pp-btn-secondary"
            >
              {book.isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4 text-success" aria-hidden="true" />
                  Restore Book
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  Archive Book
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAddCopyOpen(true)}
              className="pp-btn pp-btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Copy
            </button>
          </>
        }
      />

      <div className="pp-card grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="pp-label">Publisher &amp; Year</p>
          <p className="mt-1.5 text-sm font-medium text-ink">
            {book.publisher || '—'} {book.publicationYear ? `(${book.publicationYear})` : ''}
          </p>
        </div>
        <div>
          <p className="pp-label">Catalogue Status</p>
          <div className="mt-1.5">
            {book.isArchived ? (
              <StatusBadge tone="neutral">Archived</StatusBadge>
            ) : (
              <StatusBadge tone="success">Active</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="pp-label">Physical Copies</p>
          <p className="mt-1.5 text-sm font-semibold tabular-nums text-ink">
            {book.totalCopies} total ({book.availableCopies} available, {book.issuedCopies} issued)
          </p>
        </div>
        <div>
          <p className="pp-label">Maintenance / Lost</p>
          <p className="mt-1.5 text-sm font-medium tabular-nums text-ink">
            {book.maintenanceCopies} maintenance · {book.lostCopies} lost
          </p>
        </div>
        {book.description ? (
          <div className="border-t border-border pt-4 sm:col-span-2 lg:col-span-4">
            <p className="pp-label">Synopsis</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">{book.description}</p>
          </div>
        ) : null}
      </div>

      {/* Physical Copies Table */}
      <section className="pp-card p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="pp-section-title">Physical Copy Inventory</h2>
            <p className="pp-supporting mt-0.5 text-xs">
              Issued copies are locked until returned through the Circulation Desk.
            </p>
          </div>
        </div>

        {copiesQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : copiesQuery.isError ? (
          <ErrorState
            message={
              copiesQuery.error instanceof Error ? copiesQuery.error.message : 'Failed to load copies'
            }
            onRetry={() => void copiesQuery.refetch()}
          />
        ) : !copiesQuery.data || copiesQuery.data.length === 0 ? (
          <EmptyState
            title="No physical copies registered"
            description="Add an accession-numbered physical copy so members can borrow this title."
            action={
              <button
                type="button"
                onClick={() => setAddCopyOpen(true)}
                className="pp-btn pp-btn-primary"
              >
                Add Copy
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[560px] divide-y divide-line text-sm">
              <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3">Accession #</th>
                  <th className="whitespace-nowrap px-4 py-3">Status</th>
                  <th className="whitespace-nowrap px-4 py-3">Acquired</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface-elevated">
                {copiesQuery.data.map((copy) => (
                  <tr
                    key={copy.copyId}
                    className="transition-colors duration-fast hover:bg-surface-hover"
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-ink">
                      {copy.accessionNumber}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StatusBadge tone={statusTone(copy.status)}>{copy.status}</StatusBadge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-muted">
                      {copy.createdAt ? new Date(copy.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {copy.status === 'issued' ? (
                        <span className="text-xs italic text-muted">
                          Return via Circulation
                        </span>
                      ) : (
                        <select
                          aria-label={`Change status for ${copy.accessionNumber}`}
                          value={copy.status}
                          disabled={statusMutation.isPending}
                          onChange={(e) =>
                            statusMutation.mutate({
                              copyId: copy.copyId,
                              status: e.target.value as 'available' | 'maintenance' | 'lost',
                            })
                          }
                          className="pp-input w-[164px] py-1.5 px-3 text-left text-xs"
                        >
                          <option value="available">Available</option>
                          <option value="maintenance">Maintenance</option>
                          <option value="lost">Lost</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={addCopyOpen}
        onClose={() => setAddCopyOpen(false)}
        title={`Add Physical Copy — ${book.title}`}
      >
        <form onSubmit={form.handleSubmit((v) => addCopyMutation.mutate(v))} className="space-y-4">
          <div>
            <label htmlFor="acc-num" className="pp-label mb-1.5 block">
              Accession Number
            </label>
            <input
              id="acc-num"
              {...form.register('accessionNumber')}
              placeholder="e.g. ACC-9001"
              className="pp-input font-mono"
            />
            {form.formState.errors.accessionNumber ? (
              <p className="mt-1 text-xs text-danger">
                {form.formState.errors.accessionNumber.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="copy-status" className="pp-label mb-1.5 block">
              Initial Status
            </label>
            <select id="copy-status" {...form.register('status')} className="pp-input">
              <option value="available">Available</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setAddCopyOpen(false)}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addCopyMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {addCopyMutation.isPending ? 'Adding…' : 'Add Copy'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={archiveConfirm}
        title={book.isArchived ? 'Restore Book?' : 'Archive Book?'}
        message={
          book.isArchived
            ? 'Make this title available in active member searches again?'
            : 'Hide this title from active borrowing while preserving historical circulation records?'
        }
        confirmLabel={book.isArchived ? 'Restore' : 'Archive'}
        isPending={archiveMutation.isPending}
        onClose={() => setArchiveConfirm(false)}
        onConfirm={() => archiveMutation.mutate(!book.isArchived)}
      />
    </div>
  );
}
