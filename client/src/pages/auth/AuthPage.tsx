import { zodResolver } from '@hookform/resolvers/zod';
import { BarChart3, BookOpen, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../lib/api';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid campus email address'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z.string().trim().email('Enter a valid campus email address').max(254),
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
      toast.success('Student account created');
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
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Navy Branding Panel */}
      <div className="flex flex-col justify-between bg-navy p-8 text-white lg:col-span-5 lg:p-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand">
              <BookOpen className="h-5 w-5 text-white" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-heading text-xl font-bold tracking-tight">PagePulse</h1>
              <p className="text-xs text-slate-300">Library Usage Analytics &amp; Management</p>
            </div>
          </div>

          <h2 className="mt-10 font-heading text-3xl font-bold leading-tight">
            Turn library activity into useful insights.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Unified campus library operations for administrators, librarians, and students backed by
            transactional MySQL circulation integrity.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Transactional Circulation</p>
                <p className="text-xs text-slate-300">
                  14-day lending, 3-loan cap, row-locked issue/return, and staff-managed renewals.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Live Usage Analytics</p>
                <p className="text-xs text-slate-300">
                  Real-time borrowing trends, peak visit hours (IST), and CSV reports from MySQL.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Users className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold">Role-Scoped Access</p>
                <p className="text-xs text-slate-300">
                  Dedicated workspaces for Admins, Librarians, and Students.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-10 text-xs text-slate-400">
          Library Timezone: Asia/Kolkata (+05:30)
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="flex items-center justify-center bg-canvas p-6 sm:p-10 lg:col-span-7">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-sm sm:p-8">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'login' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-md py-2 text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Student Registration
            </button>
          </div>

          {serverError ? (
            <div
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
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
                  placeholder="name@pagepulse.edu"
                  {...loginForm.register('email')}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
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
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
                {loginForm.formState.errors.password ? (
                  <p className="mt-1 text-xs text-danger">
                    {loginForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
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
                  placeholder="Aarav Sharma"
                  {...registerForm.register('fullName')}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
                {registerForm.formState.errors.fullName ? (
                  <p className="mt-1 text-xs text-danger">
                    {registerForm.formState.errors.fullName.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-medium text-ink">
                  Campus Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  placeholder="student@pagepulse.edu"
                  {...registerForm.register('email')}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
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
                    Student ID
                  </label>
                  <input
                    id="reg-student-id"
                    type="text"
                    placeholder="CS2024001"
                    {...registerForm.register('studentId')}
                    className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                  {registerForm.formState.errors.studentId ? (
                    <p className="mt-1 text-xs text-danger">
                      {registerForm.formState.errors.studentId.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="reg-dept" className="block text-xs font-medium text-ink">
                    Department (optional)
                  </label>
                  <input
                    id="reg-dept"
                    type="text"
                    placeholder="Computer Science"
                    {...registerForm.register('department')}
                    className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-ink">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  placeholder="Minimum 8 characters"
                  {...registerForm.register('password')}
                  className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
                />
                {registerForm.formState.errors.password ? (
                  <p className="mt-1 text-xs text-danger">
                    {registerForm.formState.errors.password.message}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                disabled={registerForm.formState.isSubmitting}
                className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {registerForm.formState.isSubmitting ? 'Creating account...' : 'Create Student Account'}
              </button>

              <p className="text-center text-xs text-muted">
                Public registration creates student accounts only. Staff accounts are provisioned by
                a library administrator.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
