import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'pagepulse_theme';

interface ThemeContextValue {
  theme: ThemeMode;
  isUserPreference: boolean;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
  resetToSystem: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function getStoredTheme(): ThemeMode | null {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return null;
}

export function getSystemTheme(): ThemeMode {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

let themeTransitionTimer: number | undefined;

function applyThemeToDom(theme: ThemeMode, animateTransition = false): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (animateTransition && !prefersReduced) {
    if (themeTransitionTimer !== undefined) {
      window.clearTimeout(themeTransitionTimer);
    }
    root.classList.add('pp-theme-transition');
    themeTransitionTimer = window.setTimeout(() => {
      root.classList.remove('pp-theme-transition');
      themeTransitionTimer = undefined;
    }, 220);
  }

  root.dataset.theme = theme;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'dark' ? '#101010' : '#F4F1EC');
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isUserPreference, setIsUserPreference] = useState<boolean>(() => getStoredTheme() !== null);
  const [theme, setThemeState] = useState<ThemeMode>(() => getStoredTheme() ?? getSystemTheme());

  useEffect(() => {
    applyThemeToDom(theme, false);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const onSystemChange = (event: MediaQueryListEvent) => {
      if (getStoredTheme() === null) {
        const next: ThemeMode = event.matches ? 'dark' : 'light';
        setIsUserPreference(false);
        setThemeState(next);
        applyThemeToDom(next, true);
      }
    };

    media.addEventListener('change', onSystemChange);
    return () => media.removeEventListener('change', onSystemChange);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      if (event.newValue === 'light' || event.newValue === 'dark') {
        setIsUserPreference(true);
        setThemeState(event.newValue);
        applyThemeToDom(event.newValue, true);
      } else if (event.newValue === null) {
        const sys = getSystemTheme();
        setIsUserPreference(false);
        setThemeState(sys);
        applyThemeToDom(sys, true);
      }
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    setIsUserPreference(true);
    setThemeState(next);
    applyThemeToDom(next, true);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const resetToSystem = useCallback(() => {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const sys = getSystemTheme();
    setIsUserPreference(false);
    setThemeState(sys);
    applyThemeToDom(sys, true);
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, isUserPreference, setTheme, toggleTheme, resetToSystem }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
