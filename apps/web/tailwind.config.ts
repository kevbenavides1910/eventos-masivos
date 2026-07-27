import type { Config } from 'tailwindcss';

export default {
  darkMode: ['class'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      borderRadius: { xl: '0.875rem', '2xl': '1.125rem' },
      colors: { brand: { 50: '#eef4ff', 500: '#4169e1', 600: '#3157c8', 700: '#2947a5' } },
      boxShadow: { card: '0 1px 2px rgb(15 23 42 / .04), 0 8px 24px rgb(15 23 42 / .05)' },
    },
  },
  plugins: [require('tailwindcss-animate')],
} satisfies Config;
