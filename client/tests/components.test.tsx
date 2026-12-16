import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookOpen } from 'lucide-react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsCharts } from '../src/components/analytics/AnalyticsCharts';
import { ChartCard } from '../src/components/analytics/ChartCard';
import { DateRangePicker } from '../src/components/ui/DateRangePicker';
import { ConfirmDialog, Modal } from '../src/components/ui/Modal';
import { PageHeader } from '../src/components/ui/PageHeader';
import { Pagination } from '../src/components/ui/Pagination';
import { StatCard } from '../src/components/ui/StatCard';
import { EmptyState, ErrorState, LoadingState, SuccessState } from '../src/components/ui/StateViews';
import { StatusBadge } from '../src/components/ui/StatusBadge';
import { ThemeToggle } from '../src/components/ui/ThemeToggle';
import { ThemeProvider } from '../src/context/ThemeContext';
import { useChartTheme } from '../src/hooks/useChartTheme';
import type { DashboardAnalyticsDto } from '../src/types/api';

function mockMatchMedia({ dark = false, reducedMotion = false } = {}) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches:
        query === '(prefers-color-scheme: dark)'
          ? dark
          : query === '(prefers-reduced-motion: reduce)'
            ? reducedMotion
            : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function ChartThemeProbe() {
  const ct = useChartTheme();
  return (
    <div>
      <span data-testid="grid-color">{ct.gridColor}</span>
      <span data-testid="tooltip-bg">{String(ct.tooltipStyle.backgroundColor)}</span>
      <span data-testid="chart-animate">{String(ct.animate)}</span>
    </div>
  );
}

function ModalFocusHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Launch Modal
      </button>
      <Modal open={open} title="Confirm Action" onClose={() => setOpen(false)}>
        <input aria-label="First field" type="text" />
        <button type="button" onClick={() => setOpen(false)}>
          Save Changes
        </button>
      </Modal>
    </div>
  );
}

const sampleAnalytics: DashboardAnalyticsDto = {
  range: { from: '2026-11-15', to: '2026-12-15', timezone: 'Asia/Kolkata' },
  overview: {
    totalTitles: 10,
    totalCopies: 24,
    availableCopies: 15,
    issuedCopies: 6,
    totalMembers: 7,
    overdueLoans: 2,
    visitsInRange: 18,
    activeMembersInRange: 6,
    averageBorrowingDays: 14.2,
  },
  borrowingTrend: [{ month: '2026-12', label: 'Dec 2026', loanCount: 8, returnedCount: 5 }],
  categoryBreakdown: [{ categoryId: 1, categoryName: 'Computer Science', loanCount: 8 }],
  popularBooks: [{ bookId: 1, title: 'Clean Code', loanCount: 5, uniqueBorrowers: 4 }],
  peakHours: [{ hour: 11, label: '11:00', visitCount: 6 }],
  memberActivity: [
    { status: 'Active', count: 6 },
    { status: 'Inactive', count: 1 },
  ],
  availabilityBreakdown: [
    { status: 'available', count: 15 },
    { status: 'issued', count: 6 },
    { status: 'maintenance', count: 2 },
    { status: 'lost', count: 1 },
  ],
};

describe('PagePulse Phase 4 Shared UI Components & Chart Foundation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.style.overflow = '';
    mockMatchMedia();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('renders StatCard with tabular numerals and PageHeader with breadcrumb and actions', () => {
    render(
      <div>
        <PageHeader
          breadcrumb="Catalogue / Overview"
          title="Library Inventory"
          description="Real physical copies across shelves."
          actions={<button type="button">Add Copy</button>}
        />
        <StatCard label="Total Copies" value={1284} hint="150 active titles" icon={BookOpen} />
      </div>
    );

    expect(screen.getByText('Catalogue / Overview')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Library Inventory' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Copy' })).toBeInTheDocument();
    expect(screen.getByText('1,284')).toHaveClass('tabular-nums');
    expect(screen.getByText('150 active titles')).toBeInTheDocument();
  });

  it('renders all StatusBadge tones with non-color geometric indicators', () => {
    const { container } = render(
      <div>
        <StatusBadge tone="success">Available</StatusBadge>
        <StatusBadge tone="info">Borrowed</StatusBadge>
        <StatusBadge tone="warning">Maintenance</StatusBadge>
        <StatusBadge tone="danger">Overdue</StatusBadge>
        <StatusBadge tone="neutral">Archived</StatusBadge>
        <StatusBadge tone="teal">Open Visit</StatusBadge>
      </div>
    );

    for (const label of ['Available', 'Borrowed', 'Maintenance', 'Overdue', 'Archived', 'Open Visit']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(container.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(6);
  });

  it('manages Modal focus trap, Escape closing, body scroll lock, and focus restoration', async () => {
    const user = userEvent.setup();
    render(<ModalFocusHarness />);

    const launcher = screen.getByRole('button', { name: 'Launch Modal' });
    await user.click(launcher);

    const dialog = await screen.findByRole('dialog', { name: 'Confirm Action' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.body.style.overflow).toBe('hidden');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Close modal' })).toHaveFocus();
    });

    // Tab stays trapped inside dialog
    await user.tab();
    expect(screen.getByLabelText('First field')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close modal' })).toHaveFocus();

    // Escape closes dialog, restores body overflow, and restores focus to launcher
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(document.body.style.overflow).toBe('');
    expect(launcher).toHaveFocus();
  });

  it('supports ConfirmDialog destructive actions and pending state', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onClose = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Archive Title?"
        message="Historical circulation records remain intact."
        confirmLabel="Archive"
        destructive
        onConfirm={onConfirm}
        onClose={onClose}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Archive' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('handles Pagination boundaries and DateRangePicker validation states', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onRangeChange = vi.fn();

    const { rerender } = render(
      <div>
        <Pagination
          meta={{ page: 1, limit: 15, total: 45, totalPages: 3 }}
          onPageChange={onPageChange}
        />
        <DateRangePicker
          preset="custom"
          from="2026-12-20"
          to="2026-12-10"
          onChange={onRangeChange}
        />
      </div>
    );

    expect(screen.getByRole('button', { name: /previous page/i })).toBeDisabled();
    const nextBtn = screen.getByRole('button', { name: /next page/i });
    expect(nextBtn).toBeEnabled();
    await user.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);

    expect(screen.getByRole('alert')).toHaveTextContent(
      /from date must be earlier than or equal to to date/i
    );

    rerender(
      <Pagination
        meta={{ page: 3, limit: 15, total: 45, totalPages: 3 }}
        onPageChange={onPageChange}
      />
    );
    expect(screen.getByRole('button', { name: /next page/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous page/i })).toBeEnabled();
  });

  it('renders LoadingState, EmptyState, ErrorState retry, and SuccessState', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <div>
        <LoadingState rows={3} />
        <EmptyState title="Nothing queued" description="Check back later." />
        <ErrorState message="Connection timed out" onRetry={onRetry} />
        <SuccessState title="Loan issued" message="Due in 14 days." />
      </div>
    );

    expect(screen.getByRole('status', { name: /loading data/i })).toBeInTheDocument();
    expect(screen.getByText('Nothing queued')).toBeInTheDocument();
    expect(screen.getByText('Connection timed out')).toBeInTheDocument();
    expect(screen.getByText('Loan issued')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('updates ChartTheme colors for Light/Dark mode and disables animation under reduced motion', async () => {
    const user = userEvent.setup();
    mockMatchMedia({ dark: false, reducedMotion: true });

    render(
      <ThemeProvider>
        <ThemeToggle />
        <ChartThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId('grid-color')).toHaveTextContent('#DEDAD4');
    expect(screen.getByTestId('tooltip-bg')).toHaveTextContent('#FFFFFF');
    expect(screen.getByTestId('chart-animate')).toHaveTextContent('false');

    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(screen.getByTestId('grid-color')).toHaveTextContent('#303030');
    expect(screen.getByTestId('tooltip-bg')).toHaveTextContent('#202020');
  });

  it('supports ChartCard loading, error, empty, and AnalyticsCharts table toggle', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ThemeProvider>
        <ChartCard
          title="Loading Chart"
          isEmpty={false}
          isLoading
          chart={<div />}
          table={<div />}
        />
        <ChartCard
          title="Failed Chart"
          isEmpty={false}
          error="Query failed"
          onRetry={onRetry}
          chart={<div />}
          table={<div />}
        />
        <AnalyticsCharts data={sampleAnalytics} />
      </ThemeProvider>
    );

    expect(screen.getByRole('status', { name: /loading data/i })).toBeInTheDocument();
    expect(screen.getByText('Query failed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    const tableButtons = screen.getAllByRole('button', { name: /table/i });
    await user.click(tableButtons[0]!);
    expect(screen.getByText('Dec 2026')).toBeInTheDocument();
  });
});
