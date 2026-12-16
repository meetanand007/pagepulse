import { ArrowRight, Check, Monitor, Moon, RotateCcw, Sun, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export function SettingsPage() {
  const { user } = useAuth();
  const { theme, isUserPreference, setTheme, resetToSystem } = useTheme();
  if (!user) return null;

  const isStaff = user.role === 'admin' || user.role === 'librarian';
  const isAdmin = user.role === 'admin';
  const profilePath = isStaff ? '/staff/profile' : '/student/profile';

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Workspace Settings"
        description="Manage display theme preferences and review your authenticated account context."
      />

      <div className="grid min-w-0 gap-6 lg:grid-cols-12">
        {/* Theme & Appearance */}
        <section className="pp-card min-w-0 p-5 sm:p-6 lg:col-span-7" aria-labelledby="appearance-heading">
          <div className="border-b border-line pb-4">
            <p className="pp-label">Appearance</p>
            <h2 id="appearance-heading" className="pp-section-title mt-1">
              Theme Preference
            </h2>
            <p className="pp-supporting mt-1">
              Saved locally in your browser. System preference is followed automatically until you
              choose a theme.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface-muted/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-ink">
              <Monitor className="h-4 w-4 text-muted" aria-hidden="true" />
              <span>
                Active theme:{' '}
                <strong className="font-semibold capitalize">{theme} mode</strong>
              </span>
            </div>
            <StatusBadge tone={isUserPreference ? 'info' : 'neutral'}>
              {isUserPreference ? 'Saved Preference' : 'Following System'}
            </StatusBadge>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`group flex flex-col items-start rounded-card border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.99] ${
                theme === 'light'
                  ? 'border-accent bg-surface-elevated ring-1 ring-accent'
                  : 'border-line bg-surface hover:bg-surface-hover'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-[#F4F1EC] text-[#111111] border border-[#D9D5CF]">
                  <Sun className="h-4 w-4" aria-hidden="true" />
                </span>
                {theme === 'light' ? (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-contrast">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm font-bold text-ink">Light Mode</p>
              <p className="mt-1 text-xs text-muted">
                Warm ivory canvas (#F4F1EC) with high-contrast ink typography.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`group flex flex-col items-start rounded-card border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-[0.99] ${
                theme === 'dark'
                  ? 'border-accent bg-surface-elevated ring-1 ring-accent'
                  : 'border-line bg-surface hover:bg-surface-hover'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-pill bg-[#101010] text-[#F5F4F1] border border-[#343434]">
                  <Moon className="h-4 w-4" aria-hidden="true" />
                </span>
                {theme === 'dark' ? (
                  <span className="inline-flex items-center gap-1 rounded-pill bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-contrast">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                ) : null}
              </div>
              <p className="mt-3 text-sm font-bold text-ink">Dark Mode</p>
              <p className="mt-1 text-xs text-muted">
                Matte charcoal canvas (#101010) calibrated for low-glare reading.
              </p>
            </button>
          </div>

          <div className="mt-5 flex flex-col items-start gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 text-xs text-muted">
              Clear your saved theme choice to track your OS appearance setting.
            </p>
            <button
              type="button"
              onClick={resetToSystem}
              disabled={!isUserPreference}
              className="pp-btn pp-btn-secondary shrink-0 whitespace-nowrap px-3 py-1.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Use System Default
            </button>
          </div>
        </section>

        {/* Account & Role Context */}
        <section className="pp-card flex min-w-0 flex-col justify-between p-5 sm:p-6 lg:col-span-5" aria-labelledby="account-settings-heading">
          <div>
            <div className="flex items-start justify-between gap-3 border-b border-line pb-4">
              <div>
                <p className="pp-label">Session</p>
                <h2 id="account-settings-heading" className="pp-section-title mt-1">
                  Account &amp; Role Access
                </h2>
              </div>
              <UserCheck className="h-5 w-5 text-muted" aria-hidden="true" />
            </div>

            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-muted">Signed in as</dt>
                <dd className="font-semibold text-ink text-right">{user.fullName}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-muted">Email</dt>
                <dd className="text-xs text-ink text-right break-all">{user.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-muted">Workspace Role</dt>
                <dd>
                  <StatusBadge tone="info">{user.role}</StatusBadge>
                </dd>
              </div>
              {user.studentId ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-muted">Member ID</dt>
                  <dd className="font-mono text-xs text-ink">{user.studentId}</dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-xs text-muted">Library Timezone</dt>
                <dd className="tabular-nums text-xs text-ink">Asia/Kolkata (+05:30)</dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-2 border-t border-line pt-4">
            <Link
              to={profilePath}
              className="pp-btn pp-btn-primary w-full justify-between px-4 py-2.5 text-xs"
            >
              <span>Open Account Profile</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {isAdmin ? (
              <Link
                to="/staff/users"
                className="pp-btn pp-btn-secondary w-full justify-between px-4 py-2 text-xs"
              >
                <span>Administrator: Staff &amp; User Directory</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
