import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';

export function ProfilePage() {
  const { user } = useAuth();
  if (!user) return null;

  const isStaff = user.role === 'admin' || user.role === 'librarian';
  const settingsPath = isStaff ? '/staff/settings' : '/student/settings';

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Account Profile"
        description="Verified session details from the PagePulse API."
        actions={
          <Link to={settingsPath} className="pp-btn pp-btn-secondary px-3.5 py-2 text-xs">
            Theme &amp; Preferences
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        }
      />

      <div className="pp-card max-w-xl p-6">
        <dl className="grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="pp-label">Full Name</dt>
            <dd className="mt-1.5 text-sm font-semibold text-ink">{user.fullName}</dd>
          </div>
          <div>
            <dt className="pp-label">Role</dt>
            <dd className="mt-1.5">
              <StatusBadge tone="info">{user.role}</StatusBadge>
            </dd>
          </div>
          <div>
            <dt className="pp-label">Email</dt>
            <dd className="mt-1.5 text-sm text-ink break-all">{user.email}</dd>
          </div>
          <div>
            <dt className="pp-label">Member ID</dt>
            <dd className="mt-1.5 font-mono text-sm text-ink">{user.studentId || '—'}</dd>
          </div>
          <div>
            <dt className="pp-label">Department</dt>
            <dd className="mt-1.5 text-sm text-ink">{user.department || '—'}</dd>
          </div>
          <div>
            <dt className="pp-label">Account Status</dt>
            <dd className="mt-1.5">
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
