import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ForbiddenView, LoadingState, NotFoundView } from './components/ui/StateViews';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { StaffLayout } from './layouts/StaffLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { AuthPage } from './pages/auth/AuthPage';
import type { UserRole } from './types/api';

const ProfilePage = lazy(() =>
  import('./pages/shared/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const SettingsPage = lazy(() =>
  import('./pages/shared/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const StaffOverviewPage = lazy(() =>
  import('./pages/staff/StaffOverviewPage').then((m) => ({ default: m.StaffOverviewPage }))
);
const AnalyticsPage = lazy(() =>
  import('./pages/staff/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const CataloguePage = lazy(() =>
  import('./pages/staff/CataloguePage').then((m) => ({ default: m.CataloguePage }))
);
const BookDetailPage = lazy(() =>
  import('./pages/staff/BookDetailPage').then((m) => ({ default: m.BookDetailPage }))
);
const CopiesPage = lazy(() =>
  import('./pages/staff/CopiesPage').then((m) => ({ default: m.CopiesPage }))
);
const TaxonomyPage = lazy(() =>
  import('./pages/staff/TaxonomyPage').then((m) => ({ default: m.TaxonomyPage }))
);
const CirculationPage = lazy(() =>
  import('./pages/staff/CirculationPage').then((m) => ({ default: m.CirculationPage }))
);
const MembersPage = lazy(() =>
  import('./pages/staff/MembersPage').then((m) => ({ default: m.MembersPage }))
);
const MemberDetailPage = lazy(() =>
  import('./pages/staff/MemberDetailPage').then((m) => ({ default: m.MemberDetailPage }))
);
const UsersPage = lazy(() =>
  import('./pages/staff/UsersPage').then((m) => ({ default: m.UsersPage }))
);
const VisitsPage = lazy(() =>
  import('./pages/staff/VisitsPage').then((m) => ({ default: m.VisitsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/staff/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const StudentDashboardPage = lazy(() =>
  import('./pages/student/StudentDashboardPage').then((m) => ({ default: m.StudentDashboardPage }))
);
const StudentCataloguePage = lazy(() =>
  import('./pages/student/StudentCataloguePage').then((m) => ({ default: m.StudentCataloguePage }))
);
const StudentLoansPage = lazy(() =>
  import('./pages/student/StudentLoansPage').then((m) => ({ default: m.StudentLoansPage }))
);
const StudentVisitsPage = lazy(() =>
  import('./pages/student/StudentVisitsPage').then((m) => ({ default: m.StudentVisitsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingState rows={4} />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (!allowedRoles.includes(user.role)) {
    return <ForbiddenView backTo={user.role === 'student' ? '/student' : '/staff'} />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (user) {
    return <Navigate to={user.role === 'student' ? '/student' : '/staff'} replace />;
  }
  return <>{children}</>;
}

function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'student' ? '/student' : '/staff'} replace />;
}

function UnknownRoute() {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="p-8">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <NotFoundView backTo="/login" backLabel="Go to Sign In" />
      </div>
    );
  }
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <NotFoundView
        backTo={user.role === 'student' ? '/student' : '/staff'}
        backLabel="Back to Dashboard"
      />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingState rows={5} />
        </div>
      }
    >
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <AuthPage />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/register"
          element={
            <PublicOnlyRoute>
              <AuthPage />
            </PublicOnlyRoute>
          }
        />

        {/* Admin & Librarian Routes */}
        <Route
          path="/staff"
          element={
            <RoleGuard allowedRoles={['admin', 'librarian']}>
              <StaffLayout />
            </RoleGuard>
          }
        >
          <Route index element={<StaffOverviewPage />} />
          <Route path="books" element={<CataloguePage />} />
          <Route path="books/:id" element={<BookDetailPage />} />
          <Route path="copies" element={<CopiesPage />} />
          <Route path="categories" element={<TaxonomyPage />} />
          <Route path="circulation" element={<CirculationPage defaultStatus="active" />} />
          <Route path="overdue" element={<CirculationPage defaultStatus="overdue" />} />
          <Route path="members" element={<MembersPage />} />
          <Route path="members/:id" element={<MemberDetailPage />} />
          <Route
            path="users"
            element={
              <RoleGuard allowedRoles={['admin']}>
                <UsersPage />
              </RoleGuard>
            }
          />
          <Route path="visits" element={<VisitsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundView backTo="/staff" backLabel="Back to Dashboard" />} />
        </Route>

        {/* Student Routes */}
        <Route
          path="/student"
          element={
            <RoleGuard allowedRoles={['student']}>
              <StudentLayout />
            </RoleGuard>
          }
        >
          <Route index element={<StudentDashboardPage />} />
          <Route path="books" element={<StudentCataloguePage />} />
          <Route path="loans" element={<StudentLoansPage activeOnly />} />
          <Route path="history" element={<StudentLoansPage />} />
          <Route path="visits" element={<StudentVisitsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundView backTo="/student" backLabel="Back to Dashboard" />} />
        </Route>

        <Route path="*" element={<UnknownRoute />} />
      </Routes>
    </Suspense>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster position="top-right" theme={theme} richColors />;
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
          <ThemedToaster />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
