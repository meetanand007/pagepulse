import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { setStoredToken } from '../src/lib/api';
import type { SafeUser } from '../src/types/api';

function renderAt(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify({ success: true, data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('PagePulse Frontend Foundation, RBAC Guards & UI States', () => {
  beforeEach(() => {
    setStoredToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setStoredToken(null);
  });

  it('validates student registration form fields inline', async () => {
    const user = userEvent.setup();
    renderAt('/register');

    const submitBtn = screen.getByRole('button', { name: /create student account/i });
    await user.click(submitBtn);

    expect(await screen.findByText(/student id is required for student accounts/i)).toBeInTheDocument();
    expect(screen.getByText(/full name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
  });

  it('blocks student from /staff with 403 and renders student-only shell without self-renew or reservations', async () => {
    setStoredToken('fake-student-jwt');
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

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: studentUser });
      if (url.includes('/loans/me')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                loanId: 17,
                copyId: 2,
                accessionNumber: 'ACC-1002',
                bookId: 1,
                isbn: '978-0078022159',
                title: 'Database System Concepts',
                categoryName: 'Database Systems',
                memberId: 4,
                memberName: 'Aarav Sharma',
                studentId: 'CS2024001',
                department: 'Computer Science',
                issuedBy: 2,
                issuedByName: 'Rajesh Kulkarni',
                issueDate: '2026-12-05',
                dueDate: '2026-12-19',
                returnedAt: null,
                renewalCount: 0,
                isOverdue: false,
                daysOverdue: 0,
                daysRemaining: 10,
              },
            ],
            meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/visits/me')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [],
            meta: { page: 1, limit: 5, total: 0, totalPages: 0 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/books')) {
        return new Response(
          JSON.stringify({
            success: true,
            data: [],
            meta: { page: 1, limit: 6, total: 0, totalPages: 0 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return jsonResponse({});
    });

    // Student navigating to /staff gets 403 Access Restricted
    renderAt('/staff');
    expect(await screen.findByText(/access restricted \(403\)/i)).toBeInTheDocument();

    // Student dashboard displays live loan and hides staff nav, self-renew, and reservations
    renderAt('/student');
    expect(await screen.findByText(/welcome back, aarav sharma/i)).toBeInTheDocument();
    expect(await screen.findByText('Database System Concepts')).toBeInTheDocument();
    expect(screen.queryByText(/staff & users/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /renew/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reserve/i })).not.toBeInTheDocument();
  });

  it('hides Staff & Users from librarian and blocks /staff/users with 403', async () => {
    setStoredToken('fake-librarian-jwt');
    const libUser: SafeUser = {
      userId: 2,
      fullName: 'Rajesh Kulkarni',
      email: 'rajesh.lib@pagepulse.edu',
      studentId: null,
      department: 'Central Library',
      role: 'librarian',
      isActive: true,
      createdAt: '2026-12-09',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: libUser });
      return jsonResponse({});
    });

    renderAt('/staff/users');
    expect(await screen.findByText(/access restricted \(403\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/staff & users/i)).not.toBeInTheDocument();
  });

  it('renders live admin dashboard KPIs and "No data for selected period" when series are empty', async () => {
    setStoredToken('fake-admin-jwt');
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

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/analytics/dashboard')) {
        return jsonResponse({
          range: { from: '2020-01-01', to: '2020-01-31', timezone: 'Asia/Kolkata' },
          overview: {
            totalTitles: 9,
            totalCopies: 24,
            availableCopies: 15,
            issuedCopies: 6,
            totalMembers: 6,
            overdueLoans: 2,
            visitsInRange: 0,
            activeMembersInRange: 0,
            averageBorrowingDays: 0,
          },
          borrowingTrend: [],
          categoryBreakdown: [],
          popularBooks: [],
          peakHours: [],
          memberActivity: [
            { status: 'Active', count: 0 },
            { status: 'Inactive', count: 6 },
          ],
          availabilityBreakdown: [
            { status: 'available', count: 15 },
            { status: 'issued', count: 6 },
            { status: 'maintenance', count: 2 },
            { status: 'lost', count: 1 },
          ],
        });
      }
      return jsonResponse({});
    });

    renderAt('/staff');
    expect(
      await screen.findByText('Library Overview & Analytics', {}, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText('Staff & Users')).toBeInTheDocument();
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getAllByText('No data for selected period').length).toBeGreaterThanOrEqual(3);
  });

  it('toggles Recharts analytics cards between Chart and accessible Table views when data exists', async () => {
    const user = userEvent.setup();
    setStoredToken('fake-admin-jwt');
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

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/analytics/dashboard')) {
        return jsonResponse({
          range: { from: '2026-06-01', to: '2026-12-09', timezone: 'Asia/Kolkata' },
          overview: {
            totalTitles: 9,
            totalCopies: 24,
            availableCopies: 15,
            issuedCopies: 6,
            totalMembers: 6,
            overdueLoans: 2,
            visitsInRange: 18,
            activeMembersInRange: 6,
            averageBorrowingDays: 16.8,
          },
          borrowingTrend: [
            { month: '2026-11', label: 'Nov 2026', loanCount: 6, returnedCount: 3 },
          ],
          categoryBreakdown: [
            { categoryId: 2, categoryName: 'Database Systems', loanCount: 10 },
          ],
          popularBooks: [
            { bookId: 1, title: 'Database System Concepts', loanCount: 6, uniqueBorrowers: 4 },
          ],
          peakHours: [{ hour: 10, label: '10:00', visitCount: 4 }],
          memberActivity: [
            { status: 'Active', count: 6 },
            { status: 'Inactive', count: 0 },
          ],
          availabilityBreakdown: [
            { status: 'available', count: 15 },
            { status: 'issued', count: 6 },
            { status: 'maintenance', count: 2 },
            { status: 'lost', count: 1 },
          ],
        });
      }
      return jsonResponse({});
    });

    renderAt('/staff');
    expect(
      await screen.findByText('Monthly Borrowing Trend', {}, { timeout: 5000 })
    ).toBeInTheDocument();

    const tableButtons = screen.getAllByRole('button', { name: /table/i });
    await user.click(tableButtons[0]!);
    expect(await screen.findByText('Nov 2026')).toBeInTheDocument();
  });
});
