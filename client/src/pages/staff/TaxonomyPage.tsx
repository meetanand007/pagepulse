import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../../components/ui/StateViews';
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
        description="Manage subject classifications and book authors. Only admins may delete unreferenced categories."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories */}
        <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">Categories</h2>
              <p className="text-xs text-muted">Referenced categories cannot be deleted</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCatName('');
                setCatDesc('');
                setCatModal({ open: true, editing: null });
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Category
            </button>
          </div>

          {categoriesQuery.isLoading ? <LoadingState rows={4} /> : null}
          {categoriesQuery.isError ? (
            <ErrorState message="Failed to load categories" onRetry={() => void categoriesQuery.refetch()} />
          ) : null}

          {categoriesQuery.data ? (
            <ul className="divide-y divide-line">
              {categoriesQuery.data.map((cat) => (
                <li key={cat.categoryId} className="flex items-start justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{cat.categoryName}</span>
                      <StatusBadge tone="neutral">{cat.bookCount} books</StatusBadge>
                    </div>
                    {cat.description ? (
                      <p className="mt-0.5 text-xs text-muted">{cat.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      title="Edit category"
                      onClick={() => {
                        setCatName(cat.categoryName);
                        setCatDesc(cat.description ?? '');
                        setCatModal({ open: true, editing: cat });
                      }}
                      className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {isAdmin ? (
                      <button
                        type="button"
                        disabled={cat.bookCount > 0}
                        title={
                          cat.bookCount > 0
                            ? 'Referenced by existing books'
                            : 'Delete unreferenced category'
                        }
                        onClick={() => setDeleteCatTarget(cat)}
                        className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {/* Authors */}
        <section className="rounded-xl border border-line bg-surface p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink">Authors</h2>
              <p className="text-xs text-muted">Linked via M:N book_authors records</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAuthorName('');
                setAuthorModal({ open: true, editing: null });
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Author
            </button>
          </div>

          {authorsQuery.isLoading ? <LoadingState rows={4} /> : null}
          {authorsQuery.isError ? (
            <ErrorState message="Failed to load authors" onRetry={() => void authorsQuery.refetch()} />
          ) : null}

          {authorsQuery.data ? (
            <ul className="divide-y divide-line">
              {authorsQuery.data.map((author) => (
                <li key={author.authorId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-ink">{author.authorName}</span>
                    <StatusBadge tone="neutral">{author.bookCount} titles</StatusBadge>
                  </div>
                  <button
                    type="button"
                    title="Edit author"
                    onClick={() => {
                      setAuthorName(author.authorName);
                      setAuthorModal({ open: true, editing: author });
                    }}
                    className="rounded-lg p-1.5 text-muted hover:bg-slate-100 hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>

      {/* Category Modal */}
      <Modal
        open={catModal.open}
        title={catModal.editing ? 'Edit Category' : 'Add Category'}
        onClose={() => setCatModal({ open: false, editing: null })}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCategoryMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-ink">Category Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Description</label>
            <textarea
              rows={3}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCatModal({ open: false, editing: null })}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveCategoryMutation.isPending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saveCategoryMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Author Modal */}
      <Modal
        open={authorModal.open}
        title={authorModal.editing ? 'Edit Author' : 'Add Author'}
        onClose={() => setAuthorModal({ open: false, editing: null })}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveAuthorMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-ink">Author Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAuthorModal({ open: false, editing: null })}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveAuthorMutation.isPending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saveAuthorMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteCatTarget)}
        title="Delete Category?"
        message={`Permanently delete "${deleteCatTarget?.categoryName}"? This is only permitted when zero books reference it.`}
        confirmLabel="Delete"
        destructive
        isPending={deleteCategoryMutation.isPending}
        onConfirm={() => deleteCatTarget && deleteCategoryMutation.mutate(deleteCatTarget.categoryId)}
        onClose={() => setDeleteCatTarget(null)}
      />
    </div>
  );
}
