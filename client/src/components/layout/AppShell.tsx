import { ArrowRight, ChevronRight, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import type { SafeUser } from '../../types/api';
import { PagePulseMark } from '../ui/PagePulseMark';
import { ThemeToggle } from '../ui/ThemeToggle';

export interface NavChild {
  to: string;
  label: string;
  badge?: string | number;
  end?: boolean;
  matchPrefixes?: string[];
}

export interface NavGroup {
  id: string;
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  end?: boolean;
  matchPrefixes?: string[];
  children?: NavChild[];
}

function getInitials(fullName: string): string {
  const cleaned = fullName.trim();
  if (!cleaned) return 'PP';
  const words = cleaned
    .split(/\s+/)
    .filter((w) => !/^(dr\.?|mr\.?|mrs\.?|ms\.?|jr\.?|sr\.?|ii|iii)$/i.test(w));
  const pool = words.length > 0 ? words : cleaned.split(/\s+/);
  const first = Array.from(pool[0] ?? '')[0] ?? 'P';
  const last = pool.length > 1 ? (Array.from(pool[pool.length - 1] ?? '')[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

function pathMatches(pathname: string, target: string, end?: boolean, prefixes?: string[]): boolean {
  if (end) {
    return pathname === target;
  }
  if (prefixes && prefixes.length > 0) {
    return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  return pathname === target || pathname.startsWith(`${target}/`);
}

export function AppShell({
  user,
  navGroups,
  roleLabel,
  profilePath,
  settingsPath,
  onLogout,
  children,
}: {
  user: SafeUser;
  navGroups: NavGroup[];
  roleLabel: string;
  profilePath: string;
  settingsPath: string;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileOpen = useRef(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileOpen) {
      wasMobileOpen.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      closeButtonRef.current?.focus();

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          setMobileOpen(false);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        document.body.style.overflow = previousOverflow;
      };
    }

    if (wasMobileOpen.current) {
      wasMobileOpen.current = false;
      menuTriggerRef.current?.focus();
    }
    return undefined;
  }, [mobileOpen]);

  const activeGroup = useMemo(() => {
    return (
      navGroups.find((group) =>
        pathMatches(location.pathname, group.to, group.end, group.matchPrefixes)
      ) ?? null
    );
  }, [navGroups, location.pathname]);

  const activeContextLabel = useMemo(() => {
    if (!activeGroup) return roleLabel;
    const matchedChild = activeGroup.children?.find((c) =>
      pathMatches(location.pathname, c.to, c.end, c.matchPrefixes)
    );
    if (matchedChild && matchedChild.label !== activeGroup.label) {
      return matchedChild.label;
    }
    if (/^\/staff\/books\/\d+/.test(location.pathname)) return 'Book Details';
    if (/^\/staff\/members\/\d+/.test(location.pathname)) return 'Member Details';
    return activeGroup.label;
  }, [activeGroup, location.pathname, roleLabel]);

  const initials = useMemo(() => getInitials(user.fullName), [user.fullName]);

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      {/* Subtle geometric arc watermark in lower sidebar */}
      <svg
        viewBox="0 0 240 240"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-14 -left-14 h-56 w-56 text-white/[0.04]"
      >
        <circle cx="120" cy="120" r="108" stroke="currentColor" strokeWidth="24" />
      </svg>

      <nav
        className="relative z-10 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3.5 py-5"
        aria-label="Main navigation"
      >
        {navGroups.map((group) => {
          const Icon = group.icon;
          const groupActive = pathMatches(
            location.pathname,
            group.to,
            group.end,
            group.matchPrefixes
          );

          return (
            <div key={group.id} className="space-y-1">
              <NavLink
                to={group.to}
                end={group.end}
                onClick={onNavigate}
                className={() =>
                  `group flex min-h-[42px] items-center justify-between rounded-pill px-3.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-[0.98] ${
                    groupActive
                      ? 'bg-sidebar-active text-sidebar-active-text font-semibold shadow-sm'
                      : 'text-sidebar-text hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{group.label}</span>
                </span>
                {group.badge !== undefined ? (
                  <span
                    className={`rounded-pill px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      groupActive ? 'bg-black/10 text-sidebar-active-text' : 'bg-white/15 text-white'
                    }`}
                  >
                    {group.badge}
                  </span>
                ) : null}
              </NavLink>

              {group.children && group.children.length > 0 ? (
                <div className="ml-5 space-y-0.5 border-l border-white/15 pl-3">
                  {group.children.map((child) => {
                    const childActive = pathMatches(
                      location.pathname,
                      child.to,
                      child.end,
                      child.matchPrefixes
                    );
                    return (
                      <NavLink
                        key={child.to}
                        to={child.to}
                        end={child.end}
                        onClick={onNavigate}
                        className={() =>
                          `flex min-h-[34px] items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                            childActive
                              ? 'bg-white/15 font-semibold text-white'
                              : 'text-sidebar-text/90 hover:bg-white/[0.07] hover:text-white'
                          }`
                        }
                      >
                        <span>{child.label}</span>
                        {child.badge !== undefined ? (
                          <span className="rounded-pill bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {child.badge}
                          </span>
                        ) : null}
                      </NavLink>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      {/* Editorial sidebar footer */}
      <div className="relative z-10 border-t border-white/10 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs leading-snug text-sidebar-text">
            A smarter library,
            <span className="block text-white/90">together.</span>
          </p>
          <Link
            to={settingsPath}
            onClick={onNavigate}
            aria-label="Open workspace settings"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-sidebar-active text-sidebar-active-text transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-95"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-pill focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-contrast focus:outline-none"
      >
        Skip to main content
      </a>

      {/* Desktop persistent obsidian sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 bg-sidebar text-white lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <Link
          to={navGroups[0]?.to ?? '/'}
          className="flex items-center gap-3 border-b border-white/10 px-5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
        >
          <PagePulseMark className="h-7 w-7 text-white" />
          <div>
            <p className="font-heading text-base font-bold tracking-tight text-white leading-none">
              PagePulse
            </p>
            <p className="mt-1 text-[11px] text-sidebar-text">Library Analytics</p>
          </div>
        </Link>
        {renderSidebarContent()}
      </aside>

      {/* Mobile & tablet navigation drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-dvh w-72 max-w-[85vw] flex-col bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <PagePulseMark className="h-6 w-6 text-white" />
                <span className="font-heading text-base font-bold tracking-tight">PagePulse</span>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-pill text-sidebar-text hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderSidebarContent(() => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main workspace area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/95 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 backdrop-blur-sm sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                ref={menuTriggerRef}
                type="button"
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-pill border border-line bg-surface-elevated text-ink hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent active:scale-95 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 text-xs font-medium text-muted"
                >
                  <span className="hidden sm:inline">{roleLabel}</span>
                  {activeGroup ? (
                    <>
                      <ChevronRight className="hidden h-3.5 w-3.5 sm:inline" aria-hidden="true" />
                      <span className="truncate">{activeGroup.label}</span>
                    </>
                  ) : null}
                </nav>
                <p className="truncate font-heading text-sm font-bold text-ink sm:text-base">
                  {activeContextLabel}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              <ThemeToggle />

              <Link
                to={profilePath}
                aria-label={`Account profile for ${user.fullName}`}
                className="group flex min-h-[40px] items-center gap-2.5 rounded-pill border border-line bg-surface-elevated py-1 pl-1.5 pr-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-pill bg-accent text-xs font-bold text-accent-contrast">
                  {initials}
                </span>
                <span className="hidden sm:block">
                  <span className="block max-w-[140px] truncate text-xs font-semibold text-ink leading-tight">
                    {user.fullName}
                  </span>
                  <span className="block text-[10px] font-medium uppercase tracking-wider text-muted">
                    {roleLabel}
                  </span>
                </span>
              </Link>

              <button
                type="button"
                onClick={onLogout}
                aria-label="Logout"
                className="pp-btn pp-btn-secondary min-h-[40px] px-3 py-1.5 text-xs"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] focus:outline-none sm:px-6 lg:px-8"
        >
          <div key={location.pathname} className="pp-route-enter mx-auto w-full min-w-0 max-w-[1440px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
