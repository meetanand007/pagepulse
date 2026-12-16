import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtml from '../index.html?raw';
import { AppShell } from '../src/components/layout/AppShell';
import { ThemeToggle } from '../src/components/ui/ThemeToggle';
import { AuthProvider } from '../src/context/AuthContext';
import { THEME_STORAGE_KEY, ThemeProvider } from '../src/context/ThemeContext';
import { AuthPage } from '../src/pages/auth/AuthPage';
import { LayoutDashboard } from 'lucide-react';

type MediaListener = (event: MediaQueryListEvent) => void;

function mockSystemColorScheme(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<MediaListener>();

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return query === '(prefers-color-scheme: dark)' ? dark : false;
      },
      media: query,
      onchange: null,
      addEventListener: (_event: string, listener: MediaListener) => {
        listeners.add(listener);
      },
      removeEventListener: (_event: string, listener: MediaListener) => {
        listeners.delete(listener);
      },
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });

  return {
    triggerSystemChange(nextDark: boolean) {
      dark = nextDark;
      const evt = { matches: nextDark, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent;
      listeners.forEach((fn) => fn(evt));
    },
  };
}

function renderToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
}

describe('PagePulse Theme System & Accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark', 'pp-theme-transition');
    document.documentElement.style.colorScheme = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('respects system light preference on first visit when no preference is saved', () => {
    mockSystemColorScheme(false);
    renderToggle();

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe('light');

    const btn = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
  });

  it('respects system dark preference on first visit when no preference is saved', () => {
    mockSystemColorScheme(true);
    renderToggle();

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');

    const btn = screen.getByRole('button', { name: /switch to light mode/i });
    expect(btn).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches light-to-dark and dark-to-light via click and persists across remount/refresh', async () => {
    const user = userEvent.setup();
    mockSystemColorScheme(false);
    const { unmount } = renderToggle();

    const toDarkBtn = screen.getByRole('button', { name: /switch to dark mode/i });
    await user.click(toDarkBtn);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    // Simulate page refresh by unmounting and re-mounting provider while system is light
    unmount();
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('dark');
    const toLightBtn = screen.getByRole('button', { name: /switch to light mode/i });
    expect(toLightBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(toLightBtn);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('ensures saved user preference overrides system preference and system changes', async () => {
    const user = userEvent.setup();
    const mediaCtrl = mockSystemColorScheme(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('dark');

    // System changes to light; user preference must remain dark
    act(() => {
      mediaCtrl.triggerSystemChange(false);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');

    // User switches back to light; system later changes to dark; user preference stays light
    await user.click(screen.getByRole('button', { name: /switch to light mode/i }));
    act(() => {
      mediaCtrl.triggerSystemChange(true);
    });
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('updates automatically on system preference change when no user preference is saved', () => {
    const mediaCtrl = mockSystemColorScheme(false);
    renderToggle();
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => {
      mediaCtrl.triggerSystemChange(true);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('supports keyboard focus and Space/Enter activation with accessible button semantics', async () => {
    const user = userEvent.setup();
    mockSystemColorScheme(false);
    renderToggle();

    await user.tab();
    const btn = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(btn).toHaveFocus();
    expect(btn.className).toContain('pp-btn');

    await user.keyboard('{Enter}');
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.keyboard(' ');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('executes index.html pre-paint theme script without flash for saved and system themes', () => {
    const match = indexHtml.match(/<script>\s*([\s\S]*?)\s*<\/script>/);
    expect(match).not.toBeNull();
    const bootstrapCode = match![1];

    const meta = document.createElement('meta');
    meta.setAttribute('name', 'theme-color');
    meta.setAttribute('content', '#F4F1EC');
    document.head.appendChild(meta);

    // 1. Saved dark overrides system light
    mockSystemColorScheme(false);
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    new Function(bootstrapCode)();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(meta.getAttribute('content')).toBe('#101010');

    // 2. No saved preference follows system dark
    window.localStorage.clear();
    mockSystemColorScheme(true);
    new Function(bootstrapCode)();
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(meta.getAttribute('content')).toBe('#101010');

    // 3. No saved preference follows system light
    mockSystemColorScheme(false);
    new Function(bootstrapCode)();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(meta.getAttribute('content')).toBe('#F4F1EC');

    meta.remove();
  });

  it('renders accessible theme toggle on AuthPage and switches theme cleanly', async () => {
    const user = userEvent.setup();
    mockSystemColorScheme(false);

    render(
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <AuthPage />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    );

    const toggle = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(toggle).toBeInTheDocument();
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('renders accessible theme toggle inside AppShell header and toggles theme', async () => {
    const user = userEvent.setup();
    mockSystemColorScheme(false);

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/staff']}>
          <AppShell
            user={{
              userId: 1,
              fullName: 'Library Admin',
              email: 'admin@pagepulse.example',
              studentId: null,
              department: 'Administration',
              role: 'admin',
              isActive: true,
              createdAt: '2026-12-09',
            }}
            navGroups={[{ id: 'dashboard', to: '/staff', label: 'Dashboard', icon: LayoutDashboard, end: true }]}
            roleLabel="Admin"
            profilePath="/staff/profile"
            settingsPath="/staff/settings"
            onLogout={vi.fn()}
          >
            <div>Content</div>
          </AppShell>
        </MemoryRouter>
      </ThemeProvider>
    );

    const toggle = screen.getByRole('button', { name: /switch to dark mode/i });
    expect(toggle).toBeInTheDocument();
    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
