/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        sidebar: {
          DEFAULT: 'var(--pp-sidebar-bg)',
          text: 'var(--pp-sidebar-text)',
          active: 'var(--pp-sidebar-active-bg)',
          'active-text': 'var(--pp-sidebar-active-text)',
        },
        navy: 'var(--pp-sidebar-bg)',
        canvas: 'var(--pp-bg)',
        surface: {
          DEFAULT: 'var(--pp-surface)',
          elevated: 'var(--pp-surface-elevated)',
          muted: 'var(--pp-surface-muted)',
          hover: 'var(--pp-hover-surface)',
        },
        ink: {
          DEFAULT: 'var(--pp-text-primary)',
          secondary: 'var(--pp-text-secondary)',
        },
        muted: 'var(--pp-text-secondary)',
        border: 'var(--pp-border)',
        line: 'var(--pp-border)',
        accent: {
          DEFAULT: 'var(--pp-accent)',
          hover: 'var(--pp-accent-hover)',
          contrast: 'var(--pp-accent-contrast)',
          soft: 'var(--pp-accent-soft)',
        },
        brand: {
          DEFAULT: 'var(--pp-brand-btn)',
          hover: 'var(--pp-brand-btn-hover)',
          soft: 'var(--pp-accent-soft)',
        },
        teal: {
          DEFAULT: 'var(--pp-success)',
          soft: 'var(--pp-success-soft)',
        },
        success: {
          DEFAULT: 'var(--pp-success)',
          soft: 'var(--pp-success-soft)',
          border: 'var(--pp-success-border)',
        },
        warning: {
          DEFAULT: 'var(--pp-warning)',
          soft: 'var(--pp-warning-soft)',
          border: 'var(--pp-warning-border)',
        },
        danger: {
          DEFAULT: 'var(--pp-danger)',
          contrast: 'var(--pp-danger-contrast)',
          soft: 'var(--pp-danger-soft)',
          border: 'var(--pp-danger-border)',
        },
        'chart-grid': 'var(--pp-chart-grid)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        control: 'var(--pp-radius-control)',
        card: 'var(--pp-radius-card)',
        pill: 'var(--pp-radius-pill)',
        lg: '8px',
        xl: '12px',
      },
      boxShadow: {
        elevated: 'var(--pp-shadow-elevated)',
      },
      transitionTimingFunction: {
        editorial: 'var(--pp-ease-out)',
        ui: 'var(--pp-ease-ui)',
      },
    },
  },
  plugins: [],
};
