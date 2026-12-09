/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#14243A',
        brand: {
          DEFAULT: '#3867D6',
          hover: '#2B54B8',
          soft: '#EEF3FF',
        },
        teal: {
          DEFAULT: '#16A085',
          soft: '#E6F7F4',
        },
        canvas: '#F5F7FA',
        surface: '#FFFFFF',
        ink: '#172033',
        muted: '#667085',
        line: '#E4E7EC',
        success: {
          DEFAULT: '#16803C',
          soft: '#ECFDF3',
        },
        warning: {
          DEFAULT: '#B54708',
          soft: '#FFFAEB',
        },
        danger: {
          DEFAULT: '#B42318',
          soft: '#FEF3F2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        heading: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        lg: '8px',
        xl: '12px',
      },
    },
  },
  plugins: [],
};
