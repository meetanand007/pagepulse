import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface EntityPickerPageResult<T> {
  items: T[];
  total: number;
  totalPages: number;
}

export interface EntityPickerItemView {
  id: string;
  primary: string;
  secondary?: string;
  badge?: string;
  disabled?: boolean;
}

export interface EntityPickerProps<T> {
  id?: string;
  label: string;
  placeholder?: string;
  searchPlaceholder?: string;
  value: string;
  onSelect: (id: string, item: T | null) => void;
  queryKeyPrefix: readonly unknown[];
  fetchPage: (params: { search: string; page: number }) => Promise<EntityPickerPageResult<T>>;
  mapItem: (item: T) => EntityPickerItemView;
  allowClear?: boolean;
  disabled?: boolean;
  required?: boolean;
  emptyText?: string;
  hint?: string;
}

export function EntityPicker<T>({
  id,
  label,
  placeholder = 'Select an item…',
  searchPlaceholder = 'Search…',
  value,
  onSelect,
  queryKeyPrefix,
  fetchPage,
  mapItem,
  allowClear = false,
  disabled = false,
  required = false,
  emptyText = 'No matching records found.',
  hint,
}: EntityPickerProps<T>) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const listboxId = `${controlId}-listbox`;

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [cachedSelection, setCachedSelection] = useState<EntityPickerItemView | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const query = useQuery({
    queryKey: [...queryKeyPrefix, { search, page }],
    queryFn: () => fetchPage({ search, page }),
    enabled: open || (Boolean(value) && cachedSelection?.id !== value),
  });

  const mappedItems = (query.data?.items ?? []).map((raw) => ({
    raw,
    view: mapItem(raw),
  }));

  const selectedView =
    mappedItems.find((entry) => entry.view.id === value)?.view ??
    (cachedSelection && cachedSelection.id === value ? cachedSelection : null);

  useEffect(() => {
    if (!value) {
      setCachedSelection((prev) => (prev === null ? prev : null));
      return;
    }
    const items = query.data?.items ?? [];
    for (const raw of items) {
      const view = mapItem(raw);
      if (view.id === value) {
        setCachedSelection((prev) =>
          prev &&
          prev.id === view.id &&
          prev.primary === view.primary &&
          prev.secondary === view.secondary &&
          prev.badge === view.badge
            ? prev
            : view
        );
        break;
      }
    }
  }, [value, query.data?.items]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 10);

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, query.data?.totalPages ?? 1);

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={controlId} className="pp-label">
          {label}
          {required ? <span className="ml-0.5 text-danger">*</span> : null}
        </label>
        {hint ? <span className="text-[11px] text-ink-secondary">{hint}</span> : null}
      </div>

      <div className="flex items-stretch gap-1.5">
        <button
          ref={triggerRef}
          id={controlId}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          onClick={() => setOpen((prev) => !prev)}
          className="pp-input flex min-h-[42px] w-full items-center justify-between gap-2 text-left transition-colors duration-fast"
        >
          <span className="min-w-0 flex-1 truncate">
            {selectedView ? (
              <span className="block truncate font-medium text-ink">
                {selectedView.primary}
                {selectedView.secondary ? (
                  <span className="ml-1.5 font-normal text-ink-secondary">
                    · {selectedView.secondary}
                  </span>
                ) : null}
              </span>
            ) : (
              <span className="text-ink-secondary">{placeholder}</span>
            )}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-ink-secondary transition-transform duration-fast ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {allowClear && value ? (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Clear ${label}`}
            onClick={() => {
              setCachedSelection(null);
              onSelect('', null);
            }}
            className="pp-btn pp-btn-secondary shrink-0 px-2.5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          className="absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-elevated"
          role="dialog"
          aria-label={`${label} selector`}
        >
          <div className="border-b border-border bg-surface p-2.5">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-secondary"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                aria-label={`Search ${label}`}
                className="pp-input py-1.5 pl-8 text-xs"
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-secondary tabular-nums">
              <span>
                {query.isFetching ? 'Searching…' : `${total} matching record${total === 1 ? '' : 's'}`}
              </span>
              {totalPages > 1 ? (
                <span>
                  Page {page} / {totalPages}
                </span>
              ) : null}
            </div>
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="max-h-60 overflow-y-auto divide-y divide-border"
          >
            {query.isLoading ? (
              <li className="px-3.5 py-6 text-center text-xs text-ink-secondary">
                Loading records…
              </li>
            ) : query.isError ? (
              <li className="px-3.5 py-4 text-center text-xs text-danger">
                Failed to load options.{' '}
                <button
                  type="button"
                  onClick={() => void query.refetch()}
                  className="underline hover:text-ink"
                >
                  Retry
                </button>
              </li>
            ) : mappedItems.length === 0 ? (
              <li className="px-3.5 py-6 text-center text-xs text-ink-secondary">{emptyText}</li>
            ) : (
              mappedItems.map(({ raw, view }) => {
                const isSelected = view.id === value;
                return (
                  <li key={view.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={view.disabled}
                      onClick={() => {
                        setCachedSelection(view);
                        onSelect(view.id, raw);
                        setOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-xs transition-colors duration-fast ${
                        isSelected
                          ? 'bg-accent text-accent-contrast'
                          : 'text-ink hover:bg-surface-hover'
                      } disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{view.primary}</span>
                        {view.secondary ? (
                          <span
                            className={`block truncate text-[11px] ${
                              isSelected ? 'text-accent-contrast/80' : 'text-ink-secondary'
                            }`}
                          >
                            {view.secondary}
                          </span>
                        ) : null}
                      </span>
                      {view.badge ? (
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                            isSelected
                              ? 'border-accent-contrast/30 text-accent-contrast'
                              : 'border-border bg-surface text-ink-secondary'
                          }`}
                        >
                          {view.badge}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-border bg-surface px-3 py-2 text-xs">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <span className="text-[11px] font-medium text-ink-secondary tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
