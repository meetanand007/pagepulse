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
      toast.error(err instanceof ApiError ? err.message : 'Unable to change status');
      setToggleTarget(null);
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & User Accounts"
        description="Admin-only management for librarian staff and student portal accounts."
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pp-btn pp-btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New User
          </button>
        }
      />

      <div className="pp-card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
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
            placeholder="Search name, email, or student ID..."
            aria-label="Search users"
            className="pp-input pl-9"
          />
        </div>
        <select
          aria-label="Filter by role"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="pp-input"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="librarian">Librarian</option>
          <option value="student">Student</option>
        </select>
      </div>

      {usersQuery.isLoading ? (
        <LoadingState rows={5} />
      ) : usersQuery.isError ? (
        <ErrorState
          message={
            usersQuery.error instanceof Error ? usersQuery.error.message : 'Failed to load users'
          }
          onRetry={() => void usersQuery.refetch()}
        />
      ) : !usersQuery.data || usersQuery.data.data.length === 0 ? (
        <EmptyState title="No user accounts found" />
      ) : (
        <div className="pp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-surface text-left text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Department / ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface-elevated">
                {usersQuery.data.data.map((u) => {
                  const isSelf = currentUser?.userId === u.userId;
                  return (
                    <tr
                      key={u.userId}
                      className="transition-colors duration-fast hover:bg-surface-hover"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{u.fullName}</p>
                        <p className="text-xs text-ink-secondary">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          tone={
                            u.role === 'admin'
                              ? 'warning'
                              : u.role === 'librarian'
                                ? 'info'
                                : 'neutral'
                          }
                        >
                          {u.role}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">
                        {u.studentId ? (
                          <span className="font-mono text-ink">{u.studentId} · </span>
                        ) : null}
                        {u.department || '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.isActive ? (
                          <StatusBadge tone="success">Active</StatusBadge>
                        ) : (
                          <StatusBadge tone="neutral">Inactive</StatusBadge>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isSelf ? (
                          <span className="text-xs italic text-ink-secondary">Current Session</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setToggleTarget(u)}
                            className="pp-btn pp-btn-secondary px-2.5 py-1 text-xs"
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
          <div className="px-4 py-3">
            <Pagination meta={usersQuery.data.meta} onPageChange={setPage} />
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create User Account">
        <form onSubmit={form.handleSubmit((v) => createMutation.mutate(v))} className="space-y-4">
          <div>
            <label htmlFor="u-role" className="pp-label mb-1.5 block">
              Role
            </label>
            <select id="u-role" {...form.register('role')} className="pp-input">
              <option value="librarian">Librarian</option>
              <option value="student">Student</option>
            </select>
          </div>
          <div>
            <label htmlFor="u-name" className="pp-label mb-1.5 block">
              Full Name
            </label>
            <input id="u-name" {...form.register('fullName')} className="pp-input" />
            {form.formState.errors.fullName ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.fullName.message}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="u-email" className="pp-label mb-1.5 block">
              Email
            </label>
            <input id="u-email" type="email" {...form.register('email')} className="pp-input" />
            {form.formState.errors.email ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.email.message}</p>
            ) : null}
          </div>
          {selectedRole === 'student' ? (
            <div>
              <label htmlFor="u-sid" className="pp-label mb-1.5 block">
                Student ID
              </label>
              <input id="u-sid" {...form.register('studentId')} className="pp-input font-mono" />
              {form.formState.errors.studentId ? (
                <p className="mt-1 text-xs text-danger">
                  {form.formState.errors.studentId.message}
                </p>
              ) : null}
            </div>
          ) : null}
          <div>
            <label htmlFor="u-dept" className="pp-label mb-1.5 block">
              Department
            </label>
            <input id="u-dept" {...form.register('department')} className="pp-input" />
          </div>
          <div>
            <label htmlFor="u-pass" className="pp-label mb-1.5 block">
              Temporary Password
            </label>
            <input
              id="u-pass"
              type="password"
              {...form.register('password')}
              className="pp-input"
            />
            {form.formState.errors.password ? (
              <p className="mt-1 text-xs text-danger">{form.formState.errors.password.message}</p>
            ) : null}
          </div>
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="pp-btn pp-btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="pp-btn pp-btn-primary"
            >
              {createMutation.isPending ? 'Creating…' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={toggleTarget?.isActive ? 'Deactivate Account?' : 'Activate Account?'}
        message={`Change account status for ${toggleTarget?.fullName} (${toggleTarget?.role})?`}
        confirmLabel={toggleTarget?.isActive ? 'Deactivate' : 'Activate'}
        destructive={Boolean(toggleTarget?.isActive)}
        isPending={statusMutation.isPending}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => {
          if (toggleTarget) statusMutation.mutate(toggleTarget);
        }}
      />
    </div>
  );
}
