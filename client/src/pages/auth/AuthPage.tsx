import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, BarChart3, Eye, EyeOff, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { PagePulseMark } from '../../components/ui/PagePulseMark';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/api';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid email address').max(254),
  studentId: z.string().trim().min(2, 'Student ID is required for student accounts').max(30),
  department: z.string().trim().max(100).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

type LoginValues = z.infer<typeof loginSchema>;
type RegisterValues = z.infer<typeof registerSchema>;

export function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { login, register: registerStudent } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(() =>
    location.pathname === '/register' ? 'register' : 'login'
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);

  useEffect(() => {
    setMode(location.pathname === '/register' ? 'register' : 'login');
    setServerError(null);
  }, [location.pathname]);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', studentId: '', department: '', password: '' },
  });

  const handleLogin = loginForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.fullName}`);
      navigate(user.role === 'student' ? '/student' : '/staff', { replace: true });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to sign in';
      setServerError(message);
    }
  });

  const handleRegister = registerForm.handleSubmit(async (values) => {
    setServerError(null);
    try {
      const user = await registerStudent({
        ...values,
        department: values.department?.trim() || undefined,
      });
      toast.success('Member account created');
      navigate(user.role === 'student' ? '/student' : '/staff', { replace: true });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Unable to register account';
      setServerError(message);
    }
  });

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setServerError(null);
    navigate(nextMode === 'register' ? '/register' : '/login', { replace: true });
  };

  return (
    <div className="grid min-h-dvh bg-canvas text-ink lg:grid-cols-12">
      {/* Left Editorial Obsidian Brand Panel (Reference 05 Inspiration) */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-[#0A0A0A] p-8 text-[#F5F4F1] lg:col-span-6 lg:p-12 xl:p-14">
        {/* Geometric circular arcs & subtle monochrome shelf motif */}
        <svg
          viewBox="0 0 560 560"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute -right-28 top-1/2 h-[520px] w-[520px] -translate-y-1/2 text-white/[0.06]"
        >
          <circle cx="320" cy="280" r="240" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="340" cy="280" r="188" fill="currentColor" fillOpacity="0.4" />
          <path
            d="M270 120V440M310 108V452M350 105V455M390 118V442M430 144V416"
            stroke="#0A0A0A"
            strokeWidth="3"
          />
          <path d="M210 215H465M200 290H475M218 365H460" stroke="#0A0A0A" strokeWidth="3" />
        </svg>

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <PagePulseMark className="h-9 w-9 text-[#F5F4F1]" />
            <div>
              <h1 className="font-heading text-lg font-bold tracking-tight text-white">PagePulse</h1>
              <p className="text-xs text-[#B0AEA9]">Library Usage Analytics &amp; Management</p>
            </div>
          </div>

          <div className="mt-12 max-w-lg lg:mt-16">
            <h2 className="font-display text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] text-white sm:text-5xl">
              Smarter Library.
              <span className="mt-1 block text-[#8F8D88]">Brighter Insights.</span>
            </h2>

            <div className="mt-6 flex items-center gap-3 text-sm font-medium text-[#B0AEA9]">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-pill border border-white/25 text-white">
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Manage. Analyze. Grow.</span>
            </div>
          </div>

          <div className="mt-10 grid max-w-lg gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
            <div className="space-y-1.5">
              <ShieldCheck className="h-4 w-4 text-white/90" aria-hidden="true" />
              <p className="text-xs font-semibold text-white">Transactional Loans</p>
              <p className="text-[11px] leading-relaxed text-[#B0AEA9]">
                14-day lending, 3-loan cap, row-locked issue &amp; return.
              </p>
            </div>
            <div className="space-y-1.5">
              <BarChart3 className="h-4 w-4 text-white/90" aria-hidden="true" />
              <p className="text-xs font-semibold text-white">Live MySQL Analytics</p>
              <p className="text-[11px] leading-relaxed text-[#B0AEA9]">
                Real borrowing trends, peak visit hours, and CSV exports.
              </p>
            </div>
            <div className="space-y-1.5">
              <Users className="h-4 w-4 text-white/90" aria-hidden="true" />
              <p className="text-xs font-semibold text-white">Role-Scoped Access</p>
              <p className="text-[11px] leading-relaxed text-[#B0AEA9]">
                Dedicated workspaces for admins, librarians, and members.
              </p>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-5 text-xs text-[#8F8D88]">
          <span>Library Timezone: Asia/Kolkata (+05:30)</span>
          <span>Institution-neutral library platform</span>
        </div>
      </div>

      {/* Right Authentication Form Surface */}
      <div className="relative flex min-w-0 flex-col justify-between bg-canvas p-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-10 lg:col-span-6">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">
            {mode === 'login' ? 'Sign in to continue' : 'Create a member account'}
          </span>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-6 w-full max-w-md sm:my-8">
          <div className="pp-card p-5 sm:p-8">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-[1fr_1.45fr] gap-1 rounded-pill border border-line bg-surface-muted p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[38px] whitespace-nowrap rounded-pill px-2.5 py-1.5 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:px-3 sm:text-sm ${
                  mode === 'login'
                    ? 'bg-accent text-accent-contrast shadow-sm font-semibold'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[38px] whitespace-nowrap rounded-pill px-2.5 py-1.5 text-[13px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:px-3 sm:text-sm ${
                  mode === 'register'
                    ? 'bg-accent text-accent-contrast shadow-sm font-semibold'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Student Registration
              </button>
            </div>

            {serverError ? (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {serverError}
              </div>
            ) : null}

            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="mt-6 space-y-4" noValidate>
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-ink">
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    placeholder="name@library.org"
                    {...loginForm.register('email')}
                    aria-invalid={Boolean(loginForm.formState.errors.email)}
                    className="pp-input mt-1.5"
                  />
                  {loginForm.formState.errors.email ? (
                    <p className="mt-1 text-xs text-danger">
                      {loginForm.formState.errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-ink">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      {...loginForm.register('password')}
                      aria-invalid={Boolean(loginForm.formState.errors.password)}
                      className="pp-input pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showLoginPassword}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {showLoginPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {loginForm.formState.errors.password ? (
                    <p className="mt-1 text-xs text-danger">
                      {loginForm.formState.errors.password.message}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={loginForm.formState.isSubmitting}
                  className="pp-btn pp-btn-primary mt-2 min-h-[44px] w-full text-sm"
                >
                  {loginForm.formState.isSubmitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="mt-6 space-y-4" noValidate>
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-ink">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Aarav Sharma"
                    {...registerForm.register('fullName')}
                    aria-invalid={Boolean(registerForm.formState.errors.fullName)}
                    className="pp-input mt-1.5"
                  />
                  {registerForm.formState.errors.fullName ? (
                    <p className="mt-1 text-xs text-danger">
                      {registerForm.formState.errors.fullName.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-ink">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    placeholder="member@library.org"
                    {...registerForm.register('email')}
                    aria-invalid={Boolean(registerForm.formState.errors.email)}
                    className="pp-input mt-1.5"
                  />
                  {registerForm.formState.errors.email ? (
                    <p className="mt-1 text-xs text-danger">
                      {registerForm.formState.errors.email.message}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-student-id" className="block text-xs font-medium text-ink">
                      Member / Student ID
                    </label>
                    <input
                      id="reg-student-id"
                      type="text"
                      autoCapitalize="characters"
                      placeholder="LIB-2026-001"
                      {...registerForm.register('studentId')}
                      aria-invalid={Boolean(registerForm.formState.errors.studentId)}
                      className="pp-input mt-1.5"
                    />
                    {registerForm.formState.errors.studentId ? (
                      <p className="mt-1 text-xs text-danger">
                        {registerForm.formState.errors.studentId.message}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label htmlFor="reg-dept" className="block text-xs font-medium text-ink">
                      Department / Group (optional)
                    </label>
                    <input
                      id="reg-dept"
                      type="text"
                      placeholder="General Collection"
                      {...registerForm.register('department')}
                      className="pp-input mt-1.5"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-ink">
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      {...registerForm.register('password')}
                      aria-invalid={Boolean(registerForm.formState.errors.password)}
                      className="pp-input pr-11"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showRegPassword}
                      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {showRegPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {registerForm.formState.errors.password ? (
                    <p className="mt-1 text-xs text-danger">
                      {registerForm.formState.errors.password.message}
                    </p>
                  ) : null}
                </div>

                <button
                  type="submit"
                  disabled={registerForm.formState.isSubmitting}
                  className="pp-btn pp-btn-primary mt-2 min-h-[44px] w-full text-sm"
                >
                  {registerForm.formState.isSubmitting
                    ? 'Creating account...'
                    : 'Create Student Account'}
                </button>

                <p className="text-center text-xs text-muted">
                  Public registration creates member accounts only. Librarian and administrator
                  accounts are provisioned by an administrator.
                </p>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-muted">
          Protected by role-based access control and JWT session validation.
        </p>
      </div>
    </div>
  );
}
