import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { apiGet, apiGetPaginated, buildQuery } from '../../lib/api';
import type { AuthorDto, BookDto, CategoryDto } from '../../types/api';

export function StudentCataloguePage() {
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [availability, setAvailability] = useState('');
  const [page, setPage] = useState(1);
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);

  const booksQuery = useQuery({
    queryKey: ['student-books', { search, categoryId, authorId, availability, page }],
    queryFn: () =>
      apiGetPaginated<BookDto>(
        `/books${buildQuery({ search, categoryId, authorId, availability, page, limit: 12 })}`
      ),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiGet<CategoryDto[]>('/categories'),
  });

  const authorsQuery = useQuery({
    queryKey: ['authors'],
    queryFn: () => apiGet<AuthorDto[]>('/authors'),
  });

  const detailQuery = useQuery({
    queryKey: ['student-book-detail', selectedBookId],
    queryFn: () => apiGet<{ book: BookDto }>(`/books/${selectedBookId}`),
    enabled: selectedBookId !== null,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Browse Catalogue"
        description="Search active library titles, inspect author and category info, and check physical copy availability."
      />

      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by title, ISBN, or author..."
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter category"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm md:col-span-3"
        >
          <option value="">All Categories</option>
          {categoriesQuery.data?.map((c) => (
            <option key={c.categoryId} value={c.categoryId}>
              {c.categoryName}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter author"
          value={authorId}
          onChange={(e) => {
            setAuthorId(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm md:col-span-2"
        >
          <option value="">All Authors</option>
          {authorsQuery.data?.map((a) => (
            <option key={a.authorId} value={a.authorId}>
              {a.authorName}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter availability"
          value={availability}
          onChange={(e) => {
            setAvailability(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm md:col-span-2"
        >
          <option value="">All Availability</option>
          <option value="available">Available</option>
          <option value="unavailable">All Issued</option>
        </select>
      </div>

      {booksQuery.isLoading ? <LoadingState rows={5} /> : null}
      {booksQuery.isError ? (
        <ErrorState
          message={
            booksQuery.error instanceof Error ? booksQuery.error.message : 'Failed to load catalogue'
          }
          onRetry={() => void booksQuery.refetch()}
        />
      ) : null}

      {booksQuery.data ? (
        booksQuery.data.data.length === 0 ? (
          <EmptyState title="No matching books found" />
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {booksQuery.data.data.map((book) => (
                <div
                  key={book.bookId}
                  className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge tone="info">{book.categoryName}</StatusBadge>
                      {book.availableCopies > 0 ? (
                        <StatusBadge tone="success">
                          {book.availableCopies} Available
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="warning">None Available</StatusBadge>
                      )}
                    </div>
                    <h2 className="mt-3 text-base font-bold text-ink">{book.title}</h2>
                    <p className="mt-1 text-xs text-muted">{book.authors}</p>
                    <p className="mt-2 font-mono text-[11px] text-muted">ISBN: {book.isbn}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-xs text-muted tabular-nums">
                      {book.availableCopies} / {book.totalCopies} copies available
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedBookId(book.bookId)}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      View Details
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <Pagination meta={booksQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <Modal
        open={selectedBookId !== null}
        title={detailQuery.data?.book.title ?? 'Book Details'}
        onClose={() => setSelectedBookId(null)}
      >
        {detailQuery.isLoading ? <LoadingState rows={3} /> : null}
        {detailQuery.data ? (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-muted">
              ISBN {detailQuery.data.book.isbn} · {detailQuery.data.book.categoryName}
            </p>
            <div>
              <p className="text-xs font-semibold uppercase text-muted">Authors</p>
              <p className="mt-0.5 text-ink">{detailQuery.data.book.authors}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-muted">Publisher &amp; Year</p>
              <p className="mt-0.5 text-ink">
                {detailQuery.data.book.publisher || '—'}{' '}
                {detailQuery.data.book.publicationYear
                  ? `(${detailQuery.data.book.publicationYear})`
                  : ''}
              </p>
            </div>
            {detailQuery.data.book.description ? (
              <div>
                <p className="text-xs font-semibold uppercase text-muted">Description</p>
                <p className="mt-0.5 text-ink">{detailQuery.data.book.description}</p>
              </div>
            ) : null}
            <div className="rounded-lg border border-line bg-slate-50 p-3 text-xs">
              <strong className="text-ink">Availability:</strong>{' '}
              {detailQuery.data.book.availableCopies} of {detailQuery.data.book.totalCopies} copies
              currently available at the library desk (14-day borrowing period).
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
