import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Kurumsal lacivert: sistemin ana rengi
        marka: {
          50: '#f2f6fb',
          100: '#e3ebf6',
          200: '#c6d6ec',
          300: '#9cb8dd',
          400: '#6c93c9',
          500: '#4874b3',
          600: '#355b96',
          700: '#2c4a7a',
          800: '#283f65',
          900: '#223553',
          950: '#162236',
        },
      },
      boxShadow: {
        kart: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)',
        yukselt: '0 4px 12px -2px rgb(15 23 42 / 0.10), 0 2px 4px -2px rgb(15 23 42 / 0.06)',
      },
    },
  },
  plugins: [],
}

export default config
