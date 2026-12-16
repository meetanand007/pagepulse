import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const nextLabel = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={nextLabel}
      aria-pressed={isDark}
      title={nextLabel}
      className="pp-btn inline-flex items-center gap-1.5 rounded-pill border border-line bg-surface p-1 text-xs font-medium text-ink hover:bg-surface-hover"
    >
      <span
        className={`inline-flex items-center gap-1 rounded-pill px-2 py-1 transition-colors ${
          !isDark ? 'bg-accent text-accent-contrast' : 'text-muted'
        }`}
      >
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        {!compact ? <span className="hidden md:inline">Light</span> : null}
      </span>
      <span
        className={`inline-flex items-center gap-1 rounded-pill px-2 py-1 transition-colors ${
          isDark ? 'bg-accent text-accent-contrast' : 'text-muted'
        }`}
      >
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        {!compact ? <span className="hidden md:inline">Dark</span> : null}
      </span>
    </button>
  );
}
