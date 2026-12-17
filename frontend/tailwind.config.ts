import type { Config } from 'tailwindcss';
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F8F7F3', surface: '#FFFFFF', ink: '#1E293B', muted: '#64748B', line: '#E6E2D8', sunken: '#F1EFE8',
        crimson: { 50: '#FBF1F2', 100: '#F6DDE0', 200: '#EBB9BF', 500: '#BE3945', 600: '#A52A36', 700: '#8A2029', 800: '#6E1A22' },
        forest: { 50: '#EEF4F2', 100: '#D6E5E1', 200: '#A9C9C2', 500: '#2A6A5E', 600: '#1F5249', 700: '#183D38', 800: '#112B28' },
        ok: { 50: '#EDF7F1', 600: '#1F7A4D', 700: '#17603C' }, warn: { 50: '#FDF6E7', 600: '#A8660C', 700: '#86500A' },
      },
      fontFamily: { display: ['Fraunces', 'Georgia', 'serif'], sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 0 rgba(30,41,59,0.04), 0 1px 3px rgba(30,41,59,0.06)', pop: '0 12px 32px -8px rgba(30,41,59,0.22)' },
      borderRadius: { xl: '0.875rem' },
    },
  },
  plugins: [],
} satisfies Config;
