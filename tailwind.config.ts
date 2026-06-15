import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{ts,tsx}',
    './src/components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0F4C81',
          50: '#eef4fa',
          100: '#d6e4f1',
          200: '#aecae3',
          300: '#7ba8d1',
          400: '#4880b8',
          500: '#0F4C81',
          600: '#0d426f',
          700: '#0a3358',
          800: '#082843',
          900: '#061d31',
        },
        sidebar: {
          DEFAULT: '#0b1e36',
          hover: '#13294a',
        },
      },
      fontFamily: {
        sans: ['var(--font-vazir)', 'Tahoma', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
