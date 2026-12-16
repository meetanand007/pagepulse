import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { apiDelete, apiGet, apiPatch, apiPost, ApiError } from '../../lib/api';
import type { AuthorDto, CategoryDto } from '../../types/api';

export function TaxonomyPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const queryClient = useQueryClient();

  const [catModal, setCatModal] = useState<{ open: boolean; editing: CategoryDto | null }>({
    open: false,
    editing: null,
  });
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [deleteCatTarget, setDeleteCatTarget] = useState<CategoryDto | null>(null);

  const [authorModal, setAuthorModal] = useState<{ open: boolean; editing: AuthorDto | null }>({
    open: false,
    editing: null,
  });
  const [authorName, setAuthorName] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiGet<CategoryDto[]>('/categories'),
  });

  const authorsQuery = useQuery({
    queryKey: ['authors'],
    queryFn: () => apiGet<AuthorDto[]>('/authors'),
  });

  const saveCategoryMutation = useMutation({
    mutationFn: async () => {
      if (catModal.editing) {
        return apiPatch(`/categories/${catModal.editing.categoryId}`, {
          categoryName: catName,
          description: catDesc.trim() || null,
        });
      }
      return apiPost('/categories', {
        categoryName: catName,
        description: catDesc.trim() || null,
      });
    },
    onSuccess: () => {
      toast.success(catModal.editing ? 'Category updated' : 'Category created');
      setCatModal({ open: false, editing: null });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save category');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: number) => apiDelete(`/categories/${id}`),
    onSuccess: () => {
      toast.success('Category deleted');
      setDeleteCatTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Cannot delete category');
      setDeleteCatTarget(null);
    },
  });

  const saveAuthorMutation = useMutation({
    mutationFn: async () => {
      if (authorModal.editing) {
        return apiPatch(`/authors/${authorModal.editing.authorId}`, { authorName });
      }
      return apiPost('/authors', { authorName });
    },
    onSuccess: () => {
      toast.success(authorModal.editing ? 'Author updated' : 'Author added');
      setAuthorModal({ open: false, editing: null });
      void queryClient.invalidateQueries({ queryKey: ['authors'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save author');
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories & Authors"
        description="Maintain classification subjects and standardized author names across the catalogue."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories */}
        <section className="pp-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="pp-section-title">Book Categories</h2>
              <p className="pp-supporting text-xs">
                Admin can delete unused categories with zero linked titles.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCatName('');
                setCatDesc('');
                setCatModal({ open: true, editing: null });
              }}
              className="pp-btn pp-btn-primary px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Category
            </button>
          </div>

          {categoriesQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : categoriesQuery.isError ? (
            <ErrorState
              message="Failed to load categories"
              onRetry={() => void categoriesQuery.refetch()}
            />
          ) : !categoriesQuery.data || categoriesQuery.data.length === 0 ? (
            <EmptyState title="No categories defined" />
          ) : (
            <ul className="divide-y divide-border">
              {categoriesQuery.data.map((cat) => (
                <li
                  key={cat.categoryId}
                  className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-ink">{cat.categoryName}</span>
                      <StatusBadge tone="neutral">{cat.bookCount ?? 0} books</StatusBadge>
                    </div>
                    {cat.description ? (
                      <p className="mt-1 text-xs text-ink-secondary">{cat.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCatName(cat.categoryName);
                        setCatDesc(cat.description ?? '');
                        setCatModal({ open: true, editing: cat });
                      }}
                      aria-label={`Edit ${cat.categoryName}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface-hover hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {isAdmin && (cat.bookCount ?? 0) === 0 ? (
                      <button
                        type="button"
                        onClick={() => setDeleteCatTarget(cat)}
                        aria-label={`Delete ${cat.categoryName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-danger-subtle hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Authors */}
        <section className="pp-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="pp-section-title">Authors</h2>
              <p className="pp-supporting text-xs">
                Standardized bibliographic author entries.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthorName('');
                setAuthorModal({ open: true, editing: null });
              }}
              className="pp-btn pp-btn-primary px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Author
            </button>
          </div>

          {authorsQuery.isLoading ? (
            <LoadingState rows={4} />
          ) : authorsQuery.isError ? (
            <ErrorState
              message="Failed to load authors"
              onRetry={() => void authorsQuery.refetch()}
            />
          ) : !authorsQuery.data || authorsQuery.data.length === 0 ? (
            <EmptyState title="No authors defined" />
          ) : (
            <ul className="divide-y divide-border">
              {authorsQuery.data.map((author) => (
                <li
                  key={author.authorId}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-ink">{author.authorName}</span>
                    <StatusBadge tone="neutral">{author.bookCount ?? 0} books</StatusBadge>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthorName(author.authorName);
                      setAuthorModal({ open: true, editing: author });
                    }}
                    aria-label={`Edit ${author.authorName}`}
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-secondary transition-colors duration-fast hover:bg-surface-hover hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Category modal */}
      <Modal
        open={catModal.open}
        onClose={() => setCatModal({ open: false, editing: null })}
        title={catModal.editing ? 'Edit Category' : 'Add Category'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCategoryMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="cat-name" className="pp-label mb-1.5 block">
              Category Name
            </label>
            <input
              id="cat-name"
              required
              minLength={2}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="pp-input"
            />
          </div>
          <div>
            <label htmlFor="cat-desc" className="pp-label mb-1.5 block">
              Description
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="pp-input min-h-[84px]"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setCatModal({ open: false, editing: null })}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveCategoryMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {saveCategoryMutation.isPending ? 'Saving…' : 'Save Category'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Author modal */}
      <Modal
        open={authorModal.open}
        onClose={() => setAuthorModal({ open: false, editing: null })}
        title={authorModal.editing ? 'Edit Author' : 'Add Author'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveAuthorMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="author-name" className="pp-label mb-1.5 block">
              Author Name
            </label>
            <input
              id="author-name"
              required
              minLength={2}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="pp-input"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setAuthorModal({ open: false, editing: null })}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveAuthorMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {saveAuthorMutation.isPending ? 'Saving…' : 'Save Author'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        title="Delete Empty Category?"
        message={`Permanently delete category "${deleteCatTarget?.categoryName}"?`}
        confirmLabel="Delete"
        destructive
        isPending={deleteCategoryMutation.isPending}
        onClose={() => setDeleteCatTarget(null)}
        onConfirm={() => {
          if (deleteCatTarget) deleteCategoryMutation.mutate(deleteCatTarget.categoryId);
        }}
      />
    </div>
  );
}
