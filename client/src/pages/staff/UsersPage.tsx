import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ConfirmDialog, Modal } from '../../components/ui/Modal';
import { PageHeader } from '../../components/ui/PageHeader';
import { Pagination } from '../../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateViews';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { apiGetPaginated, apiPatch, apiPost, ApiError, buildQuery } from '../../lib/api';
import type { SafeUser } from '../../types/api';

const createStaffOrStudentSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name required').max(120),
    email: z.string().trim().email('Valid email required').max(254),
    password: z.string().min(8, 'Minimum 8 characters').max(100),
    role: z.enum(['librarian', 'student']),
    studentId: z.string().trim().max(30).optional(),
    department: z.string().trim().max(100).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.role === 'student' && (!val.studentId || val.studentId.trim().length < 2)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['studentId'],
        message: 'Student ID is required for student accounts',
      });
    }
  });

type CreateUserValues = z.infer<typeof createStaffOrStudentSchema>;

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<SafeUser | null>(null);

  const usersQuery = useQuery({
    queryKey: ['admin-users', { search, role, page }],
    queryFn: () =>
      apiGetPaginated<SafeUser>(`/users${buildQuery({ search, role, page, limit: 15 })}`),
  });

  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createStaffOrStudentSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      role: 'librarian',
      studentId: '',
      department: '',
    },
  });

  const selectedRole = form.watch('role');

  const createMutation = useMutation({
    mutationFn: (vals: CreateUserValues) =>
      apiPost<{ user: SafeUser }>('/users', {
        ...vals,
        studentId: vals.role === 'student' ? vals.studentId?.trim() : null,
        department: vals.department?.trim() || null,
      }),
    onSuccess: (res) => {
      toast.success(`Created ${res.user.role} account for ${res.user.fullName}`);
      setCreateOpen(false);
      form.reset();
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to create user');
    },
  });

  const statusMutation = useMutation({
    mutationFn: (target: SafeUser) =>
      apiPatch(`/users/${target.userId}/status`, { isActive: !target.isActive }),
    onSuccess: (_res, target) => {
      toast.success(target.isActive ? 'User deactivated' : 'User activated');
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      void queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Unable to update user status');
      setToggleTarget(null);
    },
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff & User Management (Admin Only)"
        description="Provision librarian or student accounts and manage active status without losing history."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-4 w-4" />
            Create Librarian / Student
          </button>
        }
      />

      <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, or student ID..."
            className="w-full rounded-lg border border-line py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="librarian">Librarian</option>
          <option value="student">Student</option>
        </select>
      </div>

      {usersQuery.isLoading ? <LoadingState rows={5} /> : null}
      {usersQuery.isError ? (
        <ErrorState
          message={usersQuery.error instanceof Error ? usersQuery.error.message : 'Failed to load users'}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : null}

      {usersQuery.data ? (
        usersQuery.data.data.length === 0 ? (
          <EmptyState title="No users match filter" />
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs uppercase text-muted">
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 pr-4">Student ID</th>
                    <th className="py-3 pr-4">Department</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {usersQuery.data.data.map((u) => {
                    const isSelf = u.userId === currentUser?.userId;
                    return (
                      <tr key={u.userId} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-ink">{u.fullName}</p>
                          <p className="text-xs text-muted">{u.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge
                            tone={
                              u.role === 'admin'
                                ? 'info'
                                : u.role === 'librarian'
                                  ? 'teal'
                                  : 'neutral'
                            }
                          >
                            {u.role}
                          </StatusBadge>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs">{u.studentId || '—'}</td>
                        <td className="py-3 pr-4 text-xs text-muted">{u.department || '—'}</td>
                        <td className="py-3 pr-4">
                          {u.isActive ? (
                            <StatusBadge tone="success">Active</StatusBadge>
                          ) : (
                            <StatusBadge tone="neutral">Inactive</StatusBadge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          {isSelf ? (
                            <span className="text-xs text-muted">Self-protected</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(u)}
                              className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink hover:bg-slate-50"
                            >
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination meta={usersQuery.data.meta} onPageChange={setPage} />
          </div>
        )
      ) : null}

      <Modal open={createOpen} title="Create User Account" onClose={() => setCreateOpen(false)}>
        <form
          onSubmit={form.handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-ink">Role</label>
            <select
              {...form.register('role')}
              className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            >
              <option value="librarian">Librarian</option>
              <option value="student">Student</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Full Name</label>
            <input
              type="text"
              {...form.register('fullName')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
            {form.formState.errors.fullName ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.fullName.message}</p>
            ) : null}
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Email</label>
            <input
              type="email"
              {...form.register('email')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
            {form.formState.errors.email ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
            ) : null}
          </div>
          {selectedRole === 'student' ? (
            <div>
              <label className="block text-xs font-medium text-ink">Student ID</label>
              <input
                type="text"
                {...form.register('studentId')}
                className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
              />
              {form.formState.errors.studentId ? (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.studentId.message}
                </p>
              ) : null}
            </div>
          ) : null}
          <div>
            <label className="block text-xs font-medium text-ink">Department</label>
            <input
              type="text"
              {...form.register('department')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-ink">Initial Password</label>
            <input
              type="password"
              {...form.register('password')}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm"
            />
            {form.formState.errors.password ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.password.message}</p>
            ) : null}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {createMutation.isPending ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Account?' : 'Activate Account?'}
        message={`Update active status for ${toggleTarget?.fullName} (${toggleTarget?.role})?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.isActive)}
        isPending={statusMutation.isPending}
        onConfirm={() => toggleTarget && statusMutation.mutate(toggleTarget)}
        onClose={() => setToggleTarget(null)}
      />
    </div>
  );
}
