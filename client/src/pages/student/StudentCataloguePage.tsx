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

function getBookMonogram(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'BK';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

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
    <div className="space-y-6">
      <PageHeader
        title="Explore Our Collection"
        description="Browse active library titles, authors, categories, and live physical copy availability."
      />

      <div className="pp-card space-y-4 p-4 sm:p-5">
        {categoriesQuery.data && categoriesQuery.data.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
            <span className="pp-label mr-1">Subjects</span>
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

        <div className="grid gap-3 md:grid-cols-12 md:items-start">
          <div className="relative self-start md:col-span-5">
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
              placeholder="Search by title, ISBN, or author..."
              aria-label="Search books"
              className="pp-input pl-9"
            />
          </div>
          <select
            aria-label="Filter category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="pp-input md:col-span-3"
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
            className="pp-input md:col-span-2"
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
            className="pp-input md:col-span-2"
          >
            <option value="">Any Status</option>
            <option value="available">Available Only</option>
          </select>
        </div>
      </div>

      {booksQuery.isLoading ? (
        <LoadingState rows={6} />
      ) : booksQuery.isError ? (
        <ErrorState
          message={
            booksQuery.error instanceof Error ? booksQuery.error.message : 'Failed to load books'
          }
          onRetry={() => void booksQuery.refetch()}
        />
      ) : !booksQuery.data || booksQuery.data.data.length === 0 ? (
        <EmptyState
          title="No books match your search"
          description="Try broadening your search terms or clearing category filters."
        />
      ) : (
        <div className="min-w-0 space-y-4">
          <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {booksQuery.data.data.map((book) => (
              <article
                key={book.bookId}
                className="pp-card flex min-w-0 flex-col justify-between p-4 transition-colors duration-fast hover:border-ink/40"
              >
                <div className="min-w-0">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      aria-hidden="true"
                      className="flex h-20 w-14 shrink-0 items-end rounded-lg border border-border bg-surface-muted p-2"
                    >
                      <span className="font-display text-sm font-bold tracking-tight text-ink">
                        {getBookMonogram(book.title)}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-start justify-between gap-2">
                        <span className="pp-label min-w-0 truncate">{book.categoryName}</span>
                        <span className="shrink-0">
                          {book.availableCopies > 0 ? (
                            <StatusBadge tone="success">
                              {book.availableCopies}/{book.totalCopies}
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="warning">Unavailable</StatusBadge>
                          )}
                        </span>
                      </div>
                      <h3 className="mt-1.5 line-clamp-2 text-base font-bold text-ink">
                        {book.title}
                      </h3>
                      <p className="mt-0.5 line-clamp-1 text-xs text-ink-secondary">
                        {book.authors || 'Unassigned author'}
                      </p>
                      <p className="mt-1.5 font-mono text-[11px] text-ink-secondary">
                        ISBN {book.isbn}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs text-ink-secondary">
                    {book.availableCopies > 0
                      ? 'Available for circulation'
                      : 'All copies currently out'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedBookId(book.bookId)}
                    className="pp-btn pp-btn-secondary px-3 py-1 text-xs"
                  >
                    Details
                  </button>
                </div>
              </article>
            ))}
          </div>

          <div className="pp-card px-4 py-3">
            <Pagination meta={booksQuery.data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <Modal
        open={selectedBookId !== null}
        onClose={() => setSelectedBookId(null)}
        title={detailQuery.data?.book.title ?? 'Book Details'}
      >
        {detailQuery.isLoading ? (
          <LoadingState rows={3} />
        ) : detailQuery.isError ? (
          <ErrorState
            message="Unable to load book details"
            onRetry={() => void detailQuery.refetch()}
          />
        ) : detailQuery.data?.book ? (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface p-3.5 text-xs">
              <div>
                <span className="pp-label block">ISBN</span>
                <span className="mt-1 block font-mono font-semibold text-ink">
                  {detailQuery.data.book.isbn}
                </span>
              </div>
              <div>
                <span className="pp-label block">Category</span>
                <span className="mt-1 block font-semibold text-ink">
                  {detailQuery.data.book.categoryName}
                </span>
              </div>
              <div>
                <span className="pp-label block">Authors</span>
                <span className="mt-1 block text-ink">{detailQuery.data.book.authors}</span>
              </div>
              <div>
                <span className="pp-label block">Publisher / Year</span>
                <span className="mt-1 block text-ink">
                  {detailQuery.data.book.publisher || '—'}{' '}
                  {detailQuery.data.book.publicationYear
                    ? `(${detailQuery.data.book.publicationYear})`
                    : ''}
                </span>
              </div>
            </div>
            {detailQuery.data.book.description ? (
              <p className="leading-relaxed text-ink">{detailQuery.data.book.description}</p>
            ) : (
              <p className="text-xs text-ink-secondary">No synopsis available.</p>
            )}
            <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
              <span className="font-semibold tabular-nums text-ink">
                {detailQuery.data.book.availableCopies} of {detailQuery.data.book.totalCopies}{' '}
                copies available at circulation desk
              </span>
              <button
                type="button"
                onClick={() => setSelectedBookId(null)}
                className="pp-btn pp-btn-secondary px-3 py-1.5 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
