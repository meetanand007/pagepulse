import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiDelete, apiGet, apiGetPaginated, apiPatch, apiPost, ApiError, buildQuery } from '../../lib/api';
import type { AuthorDto, BookDto, CategoryDto } from '../../types/api';

const bookFormSchema = z.object({
  isbn: z.string().trim().min(5, 'ISBN must be 5–17 characters').max(17),
  title: z.string().trim().min(1, 'Title is required').max(255),
  publisher: z.string().trim().max(160).optional(),
  publicationYear: z.union([
    z.literal(''),
    z.coerce.number().int().min(1450).max(2100),
  ]),
  categoryId: z.coerce.number().int().positive('Select a category'),
  description: z.string().trim().max(5000).optional(),
  authorIds: z.array(z.number().int().positive()).min(1, 'Select at least one author'),
});

type BookFormValues = z.infer<typeof bookFormSchema>;

export function CataloguePage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [availability, setAvailability] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<BookDto | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<BookDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BookDto | null>(null);

  const booksQuery = useQuery({
    queryKey: ['books', { search, categoryId, authorId, availability, includeArchived, page }],
    queryFn: () =>
      apiGetPaginated<BookDto>(
        `/books${buildQuery({
          search,
          categoryId,
          authorId,
          availability,
          includeArchived: includeArchived ? 'true' : 'false',
          page,
          limit: 10,
        })}`
      ),
    placeholderData: keepPreviousData,
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiGet<CategoryDto[]>('/categories'),
  });

  const authorsQuery = useQuery({
    queryKey: ['authors'],
    queryFn: () => apiGet<AuthorDto[]>('/authors'),
  });

  const form = useForm<BookFormValues>({
    resolver: zodResolver(bookFormSchema),
    defaultValues: {
      isbn: '',
      title: '',
      publisher: '',
      publicationYear: '',
      categoryId: 0,
      description: '',
      authorIds: [],
    },
  });

  const openCreateModal = () => {
    setEditingBook(null);
    form.reset({
      isbn: '',
      title: '',
      publisher: '',
      publicationYear: '',
      categoryId: categoriesQuery.data?.[0]?.categoryId ?? 0,
      description: '',
      authorIds: [],
    });
    setModalOpen(true);
  };

  const openEditModal = async (book: BookDto) => {
    try {
      const detail = await apiGet<{ book: BookDto }>(`/books/${book.bookId}`);
      setEditingBook(detail.book);
      form.reset({
        isbn: detail.book.isbn,
        title: detail.book.title,
        publisher: detail.book.publisher ?? '',
        publicationYear: detail.book.publicationYear ?? '',
        categoryId: detail.book.categoryId,
        description: detail.book.description ?? '',
        authorIds: detail.book.authorList?.map((a) => a.authorId) ?? [],
      });
      setModalOpen(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Failed to load book details');
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (values: BookFormValues) => {
      const payload = {
        isbn: values.isbn,
        title: values.title,
        publisher: values.publisher?.trim() || null,
        publicationYear: values.publicationYear === '' ? null : Number(values.publicationYear),
        categoryId: values.categoryId,
        description: values.description?.trim() || null,
        authorIds: values.authorIds,
      };
      if (editingBook) {
        return apiPatch(`/books/${editingBook.bookId}`, payload);
      }
      return apiPost('/books', payload);
    },
    onSuccess: () => {
      toast.success(editingBook ? 'Book updated' : 'Book added to catalogue');
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save book');
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (book: BookDto) =>
      apiPatch(`/books/${book.bookId}/archive`, { isArchived: !book.isArchived }),
    onSuccess: (_res, book) => {
      toast.success(book.isArchived ? 'Book restored to active catalogue' : 'Book archived');
      setArchiveTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to update archive status');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (book: BookDto) => apiDelete(`/books/${book.bookId}`),
    onSuccess: () => {
      toast.success('Book deleted');
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to delete book');
      setDeleteTarget(null);
    },
  });

  const selectedAuthors = form.watch('authorIds');
  const toggleAuthor = (id: number) => {
    const next = selectedAuthors.includes(id)
      ? selectedAuthors.filter((item) => item !== id)
      : [...selectedAuthors, id];
    form.setValue('authorIds', next, { shouldValidate: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Book Catalogue"
        description="Search titles, manage bibliographic metadata, and archive retired titles safely."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Book
          </button>
        }
      />

      {/* Filter toolbar */}
      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-12">
        <div className="relative md:col-span-4">
          <Search
            className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search title, ISBN, or author..."
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink md:col-span-2"
        >
          <option value="">All Categories</option>
          {categoriesQuery.data?.map((c) => (
            <option key={c.categoryId} value={c.categoryId}>
              {c.categoryName}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by author"
          value={authorId}
          onChange={(e) => {
            setAuthorId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink md:col-span-2"
        >
          <option value="">All Authors</option>
          {authorsQuery.data?.map((a) => (
            <option key={a.authorId} value={a.authorId}>
              {a.authorName}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by availability"
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink md:col-span-2"
        >
          <option value="">All Availability</option>
          <option value="available">Available Only</option>
          <option value="unavailable">None Available</option>
        </select>

        <label className="flex items-center gap-2 text-xs font-medium text-ink md:col-span-2">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => {
              setIncludeArchived(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-line text-brand"
          />
          Include Archived
        </label>
      </div>

      {booksQuery.isLoading ? <LoadingState rows={6} /> : null}
      {booksQuery.isError ? (
        <ErrorState
          message={
            booksQuery.error instanceof Error ? booksQuery.error.message : 'Failed to load books'
          }
          onRetry={() => void booksQuery.refetch()}
        />
      ) : null}

      {booksQuery.data ? (
        booksQuery.data.data.length === 0 ? (
          <EmptyState
            title="No matching books"
            description="Adjust your search query or filters, or add a new title."
          />
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                    <th className="py-3 pr-4">Title &amp; ISBN</th>
                    <th className="py-3 pr-4">Category</th>
                    <th className="py-3 pr-4">Authors</th>
                    <th className="py-3 pr-4">Copies</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {booksQuery.data.data.map((book) => (
                    <tr key={book.bookId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4">
                        <Link
                          to={`/staff/books/${book.bookId}`}
                          className="inline-block font-semibold text-ink hover:text-brand hover:underline"
                        >
                          {book.title}
                        </Link>
                        <p className="text-xs tabular-nums text-muted">ISBN: {book.isbn}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge tone="info">{book.categoryName}</StatusBadge>
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink">{book.authors}</td>
                      <td className="py-3 pr-4 tabular-nums text-xs">
                        <span className="font-semibold text-ink">{book.availableCopies}</span> /{' '}
                        {book.totalCopies} avail
                      </td>
                      <td className="py-3 pr-4">
                        {book.isArchived ? (
                          <StatusBadge tone="neutral">Archived</StatusBadge>
                        ) : (
                          <StatusBadge tone="success">Active</StatusBadge>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/staff/books/${book.bookId}`}
                            title="View details and copies"
                            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            title="Edit book"
                            onClick={() => void openEditModal(book)}
                            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title={book.isArchived ? 'Restore book' : 'Archive book'}
                            onClick={() => setArchiveTarget(book)}
                            className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                          >
                            {book.isArchived ? (
                              <ArchiveRestore className="h-4 w-4 text-teal" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Delete book (only if zero copies)"
                            onClick={() => setDeleteTarget(book)}
                            className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={booksQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      {/* Add / Edit Book Modal */}
      <Modal
        open={modalOpen}
        title={editingBook ? `Edit: ${editingBook.title}` : 'Add New Book'}
        onClose={() => setModalOpen(false)}
      >
        <form
          onSubmit={form.handleSubmit((vals) => saveMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink">ISBN</label>
              <input
                type="text"
                {...form.register('isbn')}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
              {form.formState.errors.isbn ? (
                <p className="mt-1 text-xs text-danger">{form.formState.errors.isbn.message}</p>
              ) : null}
            </div>
            <div>
              <label className="block text-xs font-medium text-ink">Category</label>
              <select
                {...form.register('categoryId')}
                className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
              >
                <option value={0}>Select category...</option>
                {categoriesQuery.data?.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                  </option>
                ))}
              </select>
              {form.formState.errors.categoryId ? (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.categoryId.message}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">Title</label>
            <input
              type="text"
              {...form.register('title')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
            {form.formState.errors.title ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-ink">Publisher</label>
              <input
                type="text"
                {...form.register('publisher')}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink">Publication Year</label>
              <input
                type="number"
                {...form.register('publicationYear')}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">Authors</label>
            <div className="mt-1 grid max-h-36 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-line p-2.5">
              {authorsQuery.data?.map((a) => (
                <label key={a.authorId} className="flex items-center gap-2 text-xs text-ink">
                  <input
                    type="checkbox"
                    checked={selectedAuthors.includes(a.authorId)}
                    onChange={() => toggleAuthor(a.authorId)}
                    className="h-3.5 w-3.5 rounded border-line text-brand"
                  />
                  <span className="truncate">{a.authorName}</span>
                </label>
              ))}
            </div>
            {form.formState.errors.authorIds ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.authorIds.message}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-medium text-ink">Description</label>
            <textarea
              rows={2}
              {...form.register('description')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
            >
              {saveMutation.isPending ? 'Saving...' : editingBook ? 'Save Changes' : 'Create Book'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.isArchived ? 'Restore Book?' : 'Archive Book?'}
        message={
          archiveTarget?.isArchived
            ? `Restore "${archiveTarget.title}" to the active student catalogue?`
            : `Archive "${archiveTarget?.title}"? Existing circulation history is preserved, and students will no longer see it in active browse results.`
        }
        confirmLabel={archiveTarget?.isArchived ? 'Restore' : 'Archive'}
        isPending={archiveMutation.isPending}
        onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Book?"
        message={`Attempt to permanently delete "${deleteTarget?.title}". Note: MySQL and API policies block deletion if physical copies or loan history exist (archive it instead).`}
        confirmLabel="Delete"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
