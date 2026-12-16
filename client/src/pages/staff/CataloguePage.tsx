import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  ArchiveRestore,
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import {
  apiDelete,
  apiGet,
  apiGetPaginated,
  apiPatch,
  apiPost,
  ApiError,
  buildQuery,
} from '../../lib/api';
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
type PageSortKey = 'default' | 'title-asc' | 'available-desc';

function getBookMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'BK';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

export function CataloguePage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [availability, setAvailability] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [pageSort, setPageSort] = useState<PageSortKey>('default');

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

  const sortedBooks = useMemo(() => {
    const items = [...(booksQuery.data?.data ?? [])];
    if (pageSort === 'title-asc') {
      items.sort((a, b) => a.title.localeCompare(b.title));
    } else if (pageSort === 'available-desc') {
      items.sort((a, b) => b.availableCopies - a.availableCopies);
    }
    return items;
  }, [booksQuery.data?.data, pageSort]);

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
    <div className="space-y-6">
      <PageHeader
        title="Explore & Manage Collection"
        description="Search bibliographic records, manage authors and availability, and inspect physical copies."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Catalogue view mode"
              className="inline-flex rounded-full border border-border bg-surface p-0.5"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'table'}
                onClick={() => setViewMode('table')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors duration-fast ${
                  viewMode === 'table'
                    ? 'bg-accent text-accent-contrast'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                Table
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors duration-fast ${
                  viewMode === 'grid'
                    ? 'bg-accent text-accent-contrast'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                Cards
              </button>
            </div>
            <button type="button" onClick={openCreateModal} className="pp-btn pp-btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Book
            </button>
          </div>
        }
      />

      {/* Quick category filter pills + extended filter toolbar */}
      <div className="pp-card space-y-4 p-4 sm:p-5">
        {categoriesQuery.data && categoriesQuery.data.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
            <span className="pp-label mr-1">Categories</span>
            <button
              type="button"
              onClick={() => {
                setCategoryId('');
                setPage(1);
              }}
              aria-pressed={categoryId === ''}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-fast ${
                categoryId === ''
                  ? 'border-accent bg-accent text-accent-contrast'
                  : 'border-border bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink'
              }`}
            >
              All
            </button>
            {categoriesQuery.data.map((cat) => {
              const active = categoryId === String(cat.categoryId);
              return (
                <button
                  key={cat.categoryId}
                  type="button"
                  onClick={() => {
                    setCategoryId(active ? '' : String(cat.categoryId));
                    setPage(1);
                  }}
                  aria-pressed={active}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-fast ${
                    active
                      ? 'border-accent bg-accent text-accent-contrast'
                      : 'border-border bg-surface text-ink-secondary hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  {cat.categoryName}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-start">
          <div className="relative self-start md:col-span-2 lg:col-span-4">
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
              placeholder="Search title, ISBN, or author..."
              aria-label="Search catalogue"
              className="pp-input pl-9"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="pp-input lg:col-span-2"
          >
            <option value="">All Categories</option>
            {(categoriesQuery.data ?? []).map((cat) => (
              <option key={cat.categoryId} value={cat.categoryId}>
                {cat.categoryName}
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
            className="pp-input lg:col-span-2"
          >
            <option value="">All Authors</option>
            {(authorsQuery.data ?? []).map((author) => (
              <option key={author.authorId} value={author.authorId}>
                {author.authorName}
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
            className="pp-input lg:col-span-2"
          >
            <option value="">Any Availability</option>
            <option value="available">Available Now</option>
            <option value="unavailable">All Issued / Out</option>
          </select>

          <select
            aria-label="Sort loaded page"
            title="Sorts rows currently visible on this page"
            value={pageSort}
            onChange={(e) => setPageSort(e.target.value as PageSortKey)}
            className="pp-input lg:col-span-2"
          >
            <option value="default">Order: Default</option>
            <option value="title-asc">Sort: Title A–Z</option>
            <option value="available-desc">Sort: Available</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-ink">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                setIncludeArchived(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-border accent-accent"
            />
            Include archived titles
          </label>
          <span>Sorting applies to the currently loaded page.</span>
        </div>
      </div>

      {/* Results */}
      {booksQuery.isLoading ? (
        <LoadingState rows={6} />
      ) : booksQuery.isError ? (
        <ErrorState
          message={booksQuery.error instanceof Error ? booksQuery.error.message : 'Failed to load books'}
          onRetry={() => void booksQuery.refetch()}
        />
      ) : !booksQuery.data || sortedBooks.length === 0 ? (
        <EmptyState
          title="No books match your filters"
          description="Try clearing search terms, including archived titles, or adding a new book."
          action={
            <button type="button" onClick={openCreateModal} className="pp-btn pp-btn-primary">
              Add Book
            </button>
          }
        />
      ) : (
        <>
          {viewMode === 'table' ? (
            <div className="pp-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-border text-sm">
                  <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Title &amp; Authors</th>
                      <th className="px-4 py-3">ISBN</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Copies</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface-elevated">
                    {sortedBooks.map((book) => (
                      <tr
                        key={book.bookId}
                        className="transition-colors duration-fast hover:bg-surface-hover"
                      >
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/staff/books/${book.bookId}`}
                            className="font-semibold text-ink hover:underline"
                          >
                            {book.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            {book.authors || 'Unassigned author'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary">
                          {book.isbn}
                        </td>
                        <td className="px-4 py-3.5 text-ink">{book.categoryName}</td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <span className="font-semibold text-ink">{book.availableCopies}</span>
                          <span className="text-ink-secondary"> / {book.totalCopies}</span>
                        </td>
                        <td className="px-4 py-3.5">
                          {book.isArchived ? (
                            <StatusBadge tone="neutral">Archived</StatusBadge>
                          ) : book.availableCopies > 0 ? (
                            <StatusBadge tone="success">Available</StatusBadge>
                          ) : (
                            <StatusBadge tone="warning">Unavailable</StatusBadge>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              to={`/staff/books/${book.bookId}`}
                              title="View details & copies"
                              aria-label={`View ${book.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface-hover hover:text-ink"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => void openEditModal(book)}
                              title="Edit book"
                              aria-label={`Edit ${book.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface-hover hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setArchiveTarget(book)}
                              title={book.isArchived ? 'Restore book' : 'Archive book'}
                              aria-label={
                                book.isArchived ? `Restore ${book.title}` : `Archive ${book.title}`
                              }
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface-hover hover:text-ink"
                            >
                              {book.isArchived ? (
                                <ArchiveRestore className="h-4 w-4 text-success" aria-hidden="true" />
                              ) : (
                                <Archive className="h-4 w-4" aria-hidden="true" />
                              )}
                            </button>
                            {book.totalCopies === 0 ? (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(book)}
                                title="Delete book"
                                aria-label={`Delete ${book.title}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-danger-subtle hover:text-danger"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3">
                <Pagination meta={booksQuery.data.meta} onPageChange={setPage} />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {sortedBooks.map((book) => (
                  <article
                    key={book.bookId}
                    className="pp-card flex flex-col justify-between p-4 transition-colors duration-fast hover:border-ink/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div
                          aria-hidden="true"
                          className="flex h-20 w-14 shrink-0 items-end rounded-lg border border-border bg-surface-muted p-2"
                        >
                          <span className="font-display text-sm font-bold tracking-tight text-ink">
                            {getBookMonogram(book.title)}
                          </span>
                        </div>
                        {book.isArchived ? (
                          <StatusBadge tone="neutral">Archived</StatusBadge>
                        ) : book.availableCopies > 0 ? (
                          <StatusBadge tone="success">
                            {book.availableCopies}/{book.totalCopies}
                          </StatusBadge>
                        ) : (
                          <StatusBadge tone="warning">Out (0/{book.totalCopies})</StatusBadge>
                        )}
                      </div>

                      <h3 className="mt-3 line-clamp-2 text-sm font-bold text-ink">
                        <Link to={`/staff/books/${book.bookId}`} className="hover:underline">
                          {book.title}
                        </Link>
                      </h3>
                      <p className="mt-1 line-clamp-1 text-xs text-ink-secondary">
                        {book.authors || 'Unassigned author'}
                      </p>
                      <p className="mt-2 font-mono text-[11px] text-ink-secondary">
                        ISBN {book.isbn}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                      <span className="truncate text-[11px] font-medium text-ink-secondary">
                        {book.categoryName}
                      </span>
                      <div className="flex items-center gap-1">
                        <Link
                          to={`/staff/books/${book.bookId}`}
                          aria-label={`View ${book.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-secondary hover:bg-surface-hover hover:text-ink"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => void openEditModal(book)}
                          aria-label={`Edit ${book.title}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-secondary hover:bg-surface-hover hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              <div className="pp-card px-4 py-3">
                <Pagination meta={booksQuery.data.meta} onPageChange={setPage} />
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Book Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBook ? `Edit: ${editingBook.title}` : 'Add Book to Catalogue'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit((v) => saveMutation.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="book-isbn" className="pp-label mb-1.5 block">
                ISBN
              </label>
              <input id="book-isbn" {...form.register('isbn')} className="pp-input" />
              {form.formState.errors.isbn ? (
                <p className="mt-1 text-xs text-danger">{form.formState.errors.isbn.message}</p>
              ) : null}
            </div>
            <div>
              <label htmlFor="book-cat" className="pp-label mb-1.5 block">
                Category
              </label>
              <select id="book-cat" {...form.register('categoryId')} className="pp-input">
                <option value={0}>Select category...</option>
                {(categoriesQuery.data ?? []).map((cat) => (
                  <option key={cat.categoryId} value={cat.categoryId}>
                    {cat.categoryName}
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
            <label htmlFor="book-title" className="pp-label mb-1.5 block">
              Title
            </label>
            <input id="book-title" {...form.register('title')} className="pp-input" />
            {form.formState.errors.title ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="book-pub" className="pp-label mb-1.5 block">
                Publisher
              </label>
              <input id="book-pub" {...form.register('publisher')} className="pp-input" />
            </div>
            <div>
              <label htmlFor="book-year" className="pp-label mb-1.5 block">
                Publication Year
              </label>
              <input
                id="book-year"
                type="number"
                {...form.register('publicationYear')}
                className="pp-input"
              />
            </div>
          </div>

          <div>
            <span className="pp-label mb-1.5 block">Authors (select at least one)</span>
            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto rounded-lg border border-border bg-surface p-2.5 sm:grid-cols-2">
              {(authorsQuery.data ?? []).map((author) => {
                const checked = selectedAuthors.includes(author.authorId);
                return (
                  <label
                    key={author.authorId}
                    className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors duration-fast ${
                      checked
                        ? 'bg-accent text-accent-contrast font-medium'
                        : 'text-ink hover:bg-surface-hover'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAuthor(author.authorId)}
                      className="rounded border-border"
                    />
                    <span className="truncate">{author.authorName}</span>
                  </label>
                );
              })}
            </div>
            {form.formState.errors.authorIds ? (
              <p className="mt-1 text-xs text-danger">
                {form.formState.errors.authorIds.message}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="book-desc" className="pp-label mb-1.5 block">
              Description
            </label>
            <textarea
              id="book-desc"
              rows={3}
              {...form.register('description')}
              className="pp-input min-h-[84px]"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {saveMutation.isPending
                ? 'Saving…'
                : editingBook
                  ? 'Save Changes'
                  : 'Create Book'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.isArchived ? 'Restore Book?' : 'Archive Book?'}
        message={
          archiveTarget?.isArchived
            ? `"${archiveTarget.title}" will become visible again in active member searches.`
            : `"${archiveTarget?.title}" will be hidden from active member browsing while keeping historical loan records intact.`
        }
        confirmLabel={archiveTarget?.isArchived ? 'Restore Book' : 'Archive Book'}
        isPending={archiveMutation.isPending}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) archiveMutation.mutate(archiveTarget);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Book Permanently?"
        message={`Delete "${deleteTarget?.title}"? This is only permitted when zero physical copies exist.`}
        confirmLabel="Delete Book"
        destructive
        isPending={deleteMutation.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </div>
  );
}
