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
    mutationFn: ({ copyId, status }: { copyId: number; status: 'available' | 'maintenance' | 'lost' }) =>
      apiPatch(`/copies/${copyId}/status`, { status }),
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
      <div className="flex items-center gap-2 text-xs text-muted">
        <Link to="/staff/books" className="inline-flex items-center gap-1 hover:text-brand">
          <ArrowLeft className="h-3.5 w-3.5" />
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-slate-50"
            >
              {book.isArchived ? (
                <>
                  <ArchiveRestore className="h-4 w-4 text-teal" />
                  Restore Book
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" />
                  Archive Book
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setAddCopyOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <Plus className="h-4 w-4" />
              Add Copy
            </button>
          </>
        }
      />

      <div className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-xs text-muted">Publisher &amp; Year</p>
          <p className="mt-1 text-sm font-medium text-ink">
            {book.publisher || '—'} {book.publicationYear ? `(${book.publicationYear})` : ''}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Catalogue Status</p>
          <div className="mt-1">
            {book.isArchived ? (
              <StatusBadge tone="neutral">Archived</StatusBadge>
            ) : (
              <StatusBadge tone="success">Active</StatusBadge>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs text-muted">Physical Copies</p>
          <p className="mt-1 text-sm font-semibold tabular-nums text-ink">
            {book.totalCopies} total ({book.availableCopies} available, {book.issuedCopies} issued)
          </p>
        </div>
        <div>
          <p className="text-xs text-muted">Maintenance / Lost</p>
          <p className="mt-1 text-sm font-medium tabular-nums text-ink">
            {book.maintenanceCopies} maintenance · {book.lostCopies} lost
          </p>
        </div>
        {book.description ? (
          <div className="sm:col-span-2 lg:col-span-4 border-t border-line pt-3">
            <p className="text-xs text-muted">Description</p>
            <p className="mt-1 text-sm text-ink">{book.description}</p>
          </div>
        ) : null}
      </div>

      {/* Physical Copies Table */}
      <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
        <h2 className="text-base font-bold text-ink">Physical Copy Inventory</h2>
        <p className="mt-0.5 text-xs text-muted">
          Issued copies are locked until returned through the Circulation Desk.
        </p>

        {copiesQuery.isLoading ? <LoadingState rows={3} /> : null}
        {copiesQuery.data && copiesQuery.data.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No physical copies yet"
              description="Add an accession-numbered physical copy to make this title borrowable."
            />
          </div>
        ) : null}

        {copiesQuery.data && copiesQuery.data.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase text-muted">
                  <th className="py-2.5 pr-4">Accession #</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Active Borrower</th>
                  <th className="py-2.5 pr-4">Due Date</th>
                  <th className="py-2.5 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {copiesQuery.data.map((copy) => (
                  <tr key={copy.copyId}>
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-ink">
                      {copy.accessionNumber}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge tone={statusTone(copy.status)}>{copy.status}</StatusBadge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-ink">{copy.borrowerName || '—'}</td>
                    <td className="py-3 pr-4 tabular-nums text-xs text-muted">
                      {copy.dueDate || '—'}
                    </td>
                    <td className="py-3 text-right">
                      {copy.status === 'issued' ? (
                        <span className="text-xs text-muted">Active loan</span>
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
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink"
                        >
                          <option value="available">available</option>
                          <option value="maintenance">maintenance</option>
                          <option value="lost">lost</option>
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <Modal open={addCopyOpen} title="Add Physical Copy" onClose={() => setAddCopyOpen(false)}>
        <form
          onSubmit={form.handleSubmit((vals) => addCopyMutation.mutate(vals))}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-ink">Accession Number</label>
            <input
              type="text"
              placeholder="ACC-1025"
              {...form.register('accessionNumber')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
            {form.formState.errors.accessionNumber ? (
              <p className="mt-1 text-xs text-danger">
                {form.formState.errors.accessionNumber.message}
              </p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Initial Status</label>
            <select
              {...form.register('status')}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="available">available</option>
              <option value="maintenance">maintenance</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddCopyOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addCopyMutation.isPending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {addCopyMutation.isPending ? 'Adding...' : 'Add Copy'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={archiveConfirm}
        title={book.isArchived ? 'Restore Book?' : 'Archive Book?'}
        message={
          book.isArchived
            ? 'Make this title visible to students again?'
            : 'Archive this title? Existing physical copies and historical loans remain intact.'
        }
        confirmLabel={book.isArchived ? 'Restore' : 'Archive'}
        isPending={archiveMutation.isPending}
        onConfirm={() => archiveMutation.mutate(!book.isArchived)}
        onClose={() => setArchiveConfirm(false)}
      />
    </div>
  );
}
