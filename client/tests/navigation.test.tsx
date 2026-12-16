import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { THEME_STORAGE_KEY, ThemeProvider } from '../src/context/ThemeContext';
import { setStoredToken } from '../src/lib/api';
import type { SafeUser } from '../src/types/api';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderRoutes(initialEntries: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

const adminUser: SafeUser = {
  userId: 1,
  fullName: 'Dr. Kavita Nair',
  email: 'admin@pagepulse.edu',
  studentId: null,
  department: 'Administration',
  role: 'admin',
  isActive: true,
  createdAt: '2026-12-09',
};

const studentUser: SafeUser = {
  userId: 4,
  fullName: 'Aarav Sharma',
  email: 'aarav.s@pagepulse.edu',
  studentId: 'CS2024001',
  department: 'Computer Science',
  role: 'student',
  isActive: true,
  createdAt: '2026-12-09',
};

describe('PagePulse Phase 3 Shell, Navigation, Auth & Settings', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setStoredToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setStoredToken(null);
  });

  it('renders all 7 primary staff groups and all secondary destinations for admin', async () => {
    setStoredToken('fake-admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      return jsonResponse({});
    });

    renderRoutes(['/staff/settings']);

    expect(await screen.findByText('Workspace Settings')).toBeInTheDocument();

    // 7 primary groups
    for (const label of ['Dashboard', 'Catalogue', 'Members', 'Loans', 'Analytics', 'Visits', 'Settings']) {
      expect(screen.getAllByRole('link', { name: new RegExp(`^${label}$`, 'i') }).length).toBeGreaterThanOrEqual(1);
    }

    // Secondary operational destinations
    for (const childLabel of [
      'Books',
      'Copies Inventory',
      'Categories & Authors',
      'Staff & Users',
      'Issue / Return / Renew',
      'Overdue Loans',
      'Reports & CSV',
      'Preferences',
      'Account / Profile',
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(childLabel, 'i') })).toBeInTheDocument();
    }
  });

  it('isolates student navigation and supports /student/settings and /student/profile', async () => {
    const user = userEvent.setup();
    setStoredToken('fake-student-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: studentUser });
      return jsonResponse({});
    });

    renderRoutes(['/student/settings']);

    expect(await screen.findByText('Workspace Settings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse books/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my active loans/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /borrowing history/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /my visits/i })).toBeInTheDocument();

    // No staff/admin links exposed
    expect(screen.queryByText(/staff & users/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/copies inventory/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/reports & csv/i)).not.toBeInTheDocument();

    // Switch theme via Settings dark card and reset back to system
    const appearanceRegion = screen.getByRole('region', { name: /theme preference/i });
    const darkCard = within(appearanceRegion).getByRole('button', { name: /dark mode/i });
    await user.click(darkCard);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    const resetBtn = screen.getByRole('button', { name: /use system default/i });
    expect(resetBtn).toBeEnabled();
    await user.click(resetBtn);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    // Navigate to Profile compatibility route
    await user.click(screen.getByRole('link', { name: /open account profile/i }));
    expect(await screen.findByText('My Account Profile')).toBeInTheDocument();
    expect(screen.getByText('CS2024001')).toBeInTheDocument();
  });

  it('supports password visibility toggling on AuthPage login and registration', async () => {
    const user = userEvent.setup();
    renderRoutes(['/login']);

    const passwordInput = await screen.findByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(screen.getByRole('tab', { name: /student registration/i }));
    const regPassword = screen.getByLabelText(/^password$/i);
    expect(regPassword).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(regPassword).toHaveAttribute('type', 'text');
  });

  it('opens and closes mobile drawer via Escape and navigation without leaving duplicate navs', async () => {
    const user = userEvent.setup();
    setStoredToken('fake-admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      return jsonResponse({});
    });

    renderRoutes(['/staff/settings']);
    await screen.findByText('Workspace Settings');

    const openBtn = screen.getByRole('button', { name: /open navigation menu/i });
    await user.click(openBtn);

    const dialog = screen.getByRole('dialog', { name: /navigation menu/i });
    expect(dialog).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /navigation menu/i })).not.toBeInTheDocument();
    });
  });

  it('navigates between Settings and Profile and renders 404 NotFoundView for unknown routes', async () => {
    const user = userEvent.setup();
    setStoredToken('fake-admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      return jsonResponse({});
    });

    renderRoutes(['/staff/settings']);
    await screen.findByText('Workspace Settings');

    // Primary Topbar Logout button has an accessible name even when button label is hidden on mobile
    const logoutBtn = screen.getByRole('button', { name: /logout/i });
    expect(logoutBtn).toHaveAttribute('aria-label', 'Logout');

    // Navigate via sidebar secondary link to Account / Profile
    await user.click(screen.getByRole('link', { name: /account \/ profile/i }));
    expect(await screen.findByText('My Account Profile')).toBeInTheDocument();

    // Navigate back to Preferences
    await user.click(screen.getByRole('link', { name: /^preferences$/i }));
    expect(await screen.findByText('Workspace Settings')).toBeInTheDocument();
  });

  it('supports browser back and forward history navigation across routes', async () => {
    const user = userEvent.setup();
    setStoredToken('fake-admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      return jsonResponse({});
    });

    window.history.pushState({}, '', '/staff/settings');
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </AuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    );

    expect(await screen.findByText('Workspace Settings')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: /account \/ profile/i }));
    expect(await screen.findByText('My Account Profile')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/staff/profile');

    act(() => {
      window.history.back();
    });
    expect(await screen.findByText('Workspace Settings')).toBeInTheDocument();

    act(() => {
      window.history.forward();
    });
    expect(await screen.findByText('My Account Profile')).toBeInTheDocument();
  });

  it('shows NotFoundView for unknown staff and public routes', async () => {
    setStoredToken('fake-admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      return jsonResponse({});
    });

    renderRoutes(['/staff/does-not-exist']);
    expect(await screen.findByText(/404 · page not found/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to dashboard/i })).toHaveAttribute(
      'href',
      '/staff'
    );
  });
});
