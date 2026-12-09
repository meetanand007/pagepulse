import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="My Account Profile" description="Verified session details from PagePulse API." />

      <div className="max-w-xl rounded-xl border border-line bg-surface p-6 shadow-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Full Name</dt>
            <dd className="mt-1 text-sm font-semibold text-ink">{user.fullName}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Role</dt>
            <dd className="mt-1">
              <StatusBadge tone="info">{user.role}</StatusBadge>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Email</dt>
            <dd className="mt-1 text-sm text-ink">{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Student ID</dt>
            <dd className="mt-1 font-mono text-sm text-ink">{user.studentId || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Department</dt>
            <dd className="mt-1 text-sm text-ink">{user.department || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Account Status</dt>
            <dd className="mt-1">
              <StatusBadge tone={user.isActive ? 'success' : 'neutral'}>
                {user.isActive ? 'Active' : 'Inactive'}
              </StatusBadge>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
