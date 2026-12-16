import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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

function paginatedResponse(data: unknown[], page = 1, limit = 15, total?: number) {
  const actualTotal = total ?? data.length;
  return new Response(
    JSON.stringify({
      success: true,
      data,
      meta: {
        page,
        limit,
        total: actualTotal,
        totalPages: Math.max(1, Math.ceil(actualTotal / limit)),
      },
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <MemoryRouter initialEntries={[path]}>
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

const sampleDashboard = {
  range: { from: '2026-11-15', to: '2026-12-15', timezone: 'Asia/Kolkata' },
  overview: {
    totalTitles: 9,
    totalCopies: 24,
    availableCopies: 18,
    issuedCopies: 5,
    totalMembers: 100,
    overdueLoans: 1,
    visitsInRange: 14,
    activeMembersInRange: 6,
    averageBorrowingDays: 7.4,
  },
  borrowingTrend: [
    { month: '2026-11', label: 'Nov 2026', loanCount: 8, returnedCount: 6 },
    { month: '2026-12', label: 'Dec 2026', loanCount: 12, returnedCount: 7 },
  ],
  popularBooks: [
    {
      bookId: 1,
      title: 'Database System Concepts',
      loanCount: 11,
      uniqueBorrowers: 8,
    },
  ],
  categoryBreakdown: [
    { categoryId: 1, categoryName: 'Computer Science', loanCount: 14 },
  ],
  peakHours: [{ hour: 11, label: '11:00', visitCount: 5 }],
  memberActivity: [
    { status: 'Active' as const, count: 95 },
    { status: 'Inactive' as const, count: 5 },
  ],
  availabilityBreakdown: [
    { status: 'available' as const, count: 18 },
    { status: 'issued' as const, count: 5 },
  ],
};

describe('PagePulse Phase 5 Operational Pages & End-to-End Mocked Flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    document.documentElement.removeAttribute('data-theme');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('renders dedicated /staff/analytics with overdue spotlight and dashboard metrics', async () => {
    setStoredToken('staff-token');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/analytics/dashboard')) return jsonResponse(sampleDashboard);
      if (url.includes('/reports/overdue')) {
        return paginatedResponse([
          {
            loanId: 77,
            copyId: 12,
            accessionNumber: 'ACC-012',
            bookId: 1,
            isbn: '9780078022159',
            title: 'Database System Concepts',
            categoryName: 'Computer Science',
            memberId: 4,
            memberName: 'Aarav Sharma',
            memberStudentId: 'CS2024001',
            memberDepartment: 'Computer Science',
            issuedByName: 'Dr. Kavita Nair',
            issueDate: '2026-11-20',
            dueDate: '2026-12-04',
            renewalCount: 0,
            daysOverdue: 11,
          },
        ]);
      }
      return jsonResponse({});
    });

    renderAt('/staff/analytics');

    expect(
      await screen.findByRole('heading', { name: 'Usage Analytics' }, { timeout: 10000 })
    ).toBeInTheDocument();
    expect(await screen.findByText('Active Overdue Watchlist')).toBeInTheDocument();
    expect(screen.getByText('11d overdue')).toBeInTheDocument();
    expect(screen.getByText('Monthly Borrowing Trend')).toBeInTheDocument();
  }, 15000);

  it('supports catalogue category pills, view toggle (Table vs Cards), and client page sort', async () => {
    setStoredToken('staff-token');
    const fetchedUrls: string[] = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      fetchedUrls.push(url);
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.endsWith('/categories')) {
        return jsonResponse([
          { categoryId: 1, categoryName: 'Computer Science', bookCount: 4 },
          { categoryId: 2, categoryName: 'Literature', bookCount: 2 },
        ]);
      }
      if (url.endsWith('/authors')) {
        return jsonResponse([{ authorId: 1, authorName: 'Donald Knuth', bookCount: 1 }]);
      }
      if (url.includes('/books')) {
        return paginatedResponse([
          {
            bookId: 10,
            isbn: '9780201896831',
            title: 'The Art of Computer Programming',
            publisher: 'Addison-Wesley',
            publicationYear: 1997,
            categoryId: 1,
            categoryName: 'Computer Science',
            isArchived: false,
            authors: 'Donald Knuth',
            totalCopies: 3,
            availableCopies: 2,
            issuedCopies: 1,
            maintenanceCopies: 0,
            lostCopies: 0,
            createdAt: '2026-12-01',
          },
        ]);
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    renderAt('/staff/books');

    expect(
      await screen.findByRole('heading', { name: 'Explore & Manage Collection' })
    ).toBeInTheDocument();
    expect(await screen.findByText('The Art of Computer Programming')).toBeInTheDocument();

    // Switch to Card Grid view
    await user.click(screen.getByRole('button', { name: /cards/i }));
    expect(screen.getByText('TA')).toBeInTheDocument(); // Monogram for "The Art..."

    // Click category pill -> triggers GET /books with categoryId=2 (and never a fabricated sort query param)
    await user.click(screen.getByRole('button', { name: 'Literature' }));
    await waitFor(() => {
      expect(fetchedUrls.some((u) => u.includes('categoryId=2'))).toBe(true);
    });
    expect(fetchedUrls.every((u) => !u.includes('sort='))).toBe(true);
  });

  it('supports scaled member & copy EntityPickers on Circulation Desk plus issue, renew & return', async () => {
    setStoredToken('staff-token');
    let lastIssueBody: unknown = null;
    let renewedLoanId: string | null = null;
    let returnedLoanId: string | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/members') && url.includes('page=2')) {
        return paginatedResponse(
          [
            {
              memberId: 104,
              fullName: 'Zoya Khan',
              email: 'zoya@pagepulse.edu',
              studentId: 'CS2024104',
              department: 'Data Science',
              isActive: true,
              totalLoans: 1,
              activeLoans: 0,
              overdueLoans: 0,
              remainingLoanQuota: 3,
              lastLoanDate: null,
              totalVisits: 2,
              openVisits: 0,
              lastVisitAt: null,
            },
          ],
          2,
          20,
          105
        );
      }
      if (url.includes('/members')) {
        return paginatedResponse(
          [
            {
              memberId: 4,
              fullName: 'Aarav Sharma',
              email: 'aarav.s@pagepulse.edu',
              studentId: 'CS2024001',
              department: 'Computer Science',
              isActive: true,
              totalLoans: 2,
              activeLoans: 1,
              overdueLoans: 0,
              remainingLoanQuota: 2,
              lastLoanDate: '2026-12-01',
              totalVisits: 5,
              openVisits: 0,
              lastVisitAt: null,
            },
          ],
          1,
          20,
          105
        );
      }
      if (url.includes('/copies')) {
        return paginatedResponse(
          [
            {
              copyId: 350,
              bookId: 9,
              bookTitle: 'Designing Data-Intensive Applications',
              isbn: '9781449373320',
              accessionNumber: 'ACC-350',
              status: 'available',
              createdAt: '2026-12-01',
              activeLoanId: null,
              borrowerName: null,
              dueDate: null,
            },
          ],
          1,
          20,
          350
        );
      }
      if (url.endsWith('/loans') && init?.method === 'POST') {
        lastIssueBody = JSON.parse(String(init.body));
        return jsonResponse({
          loan: { loanId: 999, accessionNumber: 'ACC-350', dueDate: '2026-12-29' },
        });
      }
      if (url.endsWith('/renew') && init?.method === 'POST') {
        renewedLoanId = url;
        return jsonResponse({
          loan: { loanId: 50, accessionNumber: 'ACC-050', dueDate: '2026-12-27' },
        });
      }
      if (url.endsWith('/return') && init?.method === 'POST') {
        returnedLoanId = url;
        return jsonResponse({
          loan: { loanId: 50, accessionNumber: 'ACC-050', dueDate: '2026-12-20' },
        });
      }
      if (url.includes('/loans')) {
        return paginatedResponse([
          {
            loanId: 50,
            copyId: 50,
            accessionNumber: 'ACC-050',
            bookId: 1,
            isbn: '9780078022159',
            title: 'Database System Concepts',
            categoryName: 'Computer Science',
            memberId: 4,
            memberName: 'Aarav Sharma',
            studentId: 'CS2024001',
            department: 'Computer Science',
            issuedBy: 1,
            issuedByName: 'Dr. Kavita Nair',
            issueDate: '2026-12-06',
            dueDate: '2026-12-20',
            returnedAt: null,
            renewalCount: 0,
            isOverdue: false,
            daysOverdue: 0,
            daysRemaining: 5,
          },
        ]);
      }
      return jsonResponse({});
    });

    const user = userEvent.setup();
    renderAt('/staff/circulation');

    expect(
      await screen.findByRole('heading', { name: 'Circulation Desk' })
    ).toBeInTheDocument();

    // Open Student EntityPicker -> page 2 (record #104 of 105!)
    await user.click(screen.getByLabelText(/student member/i));
    expect(await screen.findByText(/105 matching records/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    await user.click(await screen.findByRole('option', { name: /Zoya Khan/i }));

    // Open Copy EntityPicker (record #350 of 350!)
    await user.click(screen.getByLabelText(/available physical copy/i));
    expect(await screen.findByText(/350 matching records/i)).toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /ACC-350/i }));

    // Submit issue
    await user.click(screen.getByRole('button', { name: /confirm issue/i }));
    await waitFor(() => {
      expect(lastIssueBody).toEqual({ memberId: 104, copyId: 350 });
    });

    // Renew flow
    await user.click(screen.getByRole('button', { name: /renew/i }));
    const confirmDialog = await screen.findByRole('dialog');
    await user.click(within(confirmDialog).getByRole('button', { name: /confirm renewal/i }));
    await waitFor(() => expect(renewedLoanId).toContain('/loans/50/renew'));

    // Return flow
    await user.click(screen.getByRole('button', { name: /^return$/i }));
    const returnDialog = await screen.findByRole('dialog');
    await user.click(within(returnDialog).getByRole('button', { name: /confirm return/i }));
    await waitFor(() => expect(returnedLoanId).toContain('/loans/50/return'));
  });

  it('supports Visits filtering without unsupported text search param and CSV export in Reports', async () => {
    setStoredToken('staff-token');
    const visitUrls: string[] = [];
    let csvCalled = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ user: adminUser });
      if (url.includes('/analytics/dashboard')) return jsonResponse(sampleDashboard);
      if (url.includes('/members')) {
        return paginatedResponse([
          {
            memberId: 4,
            fullName: 'Aarav Sharma',
            email: 'aarav.s@pagepulse.edu',
            studentId: 'CS2024001',
            department: 'Computer Science',
            isActive: true,
            totalLoans: 0,
            activeLoans: 0,
            overdueLoans: 0,
            remainingLoanQuota: 3,
            lastLoanDate: null,
            totalVisits: 1,
            openVisits: 1,
            lastVisitAt: '2026-12-15T09:00:00Z',
          },
        ]);
      }
      if (url.includes('/visits')) {
        visitUrls.push(url);
        return paginatedResponse([
          {
            visitId: 88,
            memberId: 4,
            memberName: 'Aarav Sharma',
            studentId: 'CS2024001',
            department: 'Computer Science',
            checkIn: '2026-12-15T09:00:00.000Z',
            checkOut: null,
            durationMinutes: null,
          },
        ]);
      }
      if (url.includes('/reports/loans.csv')) {
        csvCalled = true;
        return new Response('loan_id,title\n1,Database System Concepts\n', {
          status: 200,
          headers: { 'Content-Type': 'text/csv' },
        });
      }
      if (url.includes('/reports/loans')) return paginatedResponse([]);
      return jsonResponse({});
    });

    // JSDOM URL helpers for CSV download
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-csv');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlSpy, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlSpy, configurable: true });

    const user = userEvent.setup();
    renderAt('/staff/visits');

    expect(await screen.findByRole('heading', { name: 'Library Visits' })).toBeInTheDocument();
    await user.click(screen.getByLabelText(/open only/i));
    await waitFor(() => {
      expect(visitUrls.some((u) => u.includes('openOnly=true'))).toBe(true);
    });
    expect(visitUrls.every((u) => !u.includes('search='))).toBe(true);

    // Also render Reports page and trigger CSV export
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    renderAt('/staff/reports');
    const exportBtn = await screen.findByRole('button', { name: /export loans csv/i });
    await user.click(exportBtn);
    await waitFor(() => expect(csvCalled).toBe(true));
  });

  it('renders isolated Student Portal pages without staff actions in dark theme', async () => {
    setStoredToken('student-token');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/auth/me')) return jsonResponse({ user: studentUser });
      if (url.endsWith('/categories')) {
        return jsonResponse([{ categoryId: 1, categoryName: 'Computer Science', bookCount: 1 }]);
      }
      if (url.endsWith('/authors')) return jsonResponse([]);
      if (url.includes('/books')) {
        return paginatedResponse([
          {
            bookId: 1,
            isbn: '9780078022159',
            title: 'Database System Concepts',
            publisher: 'McGraw-Hill',
            publicationYear: 2019,
            categoryId: 1,
            categoryName: 'Computer Science',
            isArchived: false,
            authors: 'Silberschatz',
            totalCopies: 3,
            availableCopies: 2,
            issuedCopies: 1,
            maintenanceCopies: 0,
            lostCopies: 0,
            createdAt: '2026-12-01',
          },
        ]);
      }
      return jsonResponse({});
    });

    renderAt('/student/books');

    expect(
      await screen.findByRole('heading', { name: 'Explore Our Collection' }, { timeout: 4000 })
    ).toBeInTheDocument();
    expect(await screen.findByText('Database System Concepts')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add book/i })).not.toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
