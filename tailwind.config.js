/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        void: '#050608',
        carbon: '#0b0e13',
        gunmetal: '#141920',
        silver: '#c9ced6',
        steel: '#8d97a5',
        blue: { DEFAULT: '#1c69d4', bright: '#5aa7ff' },
      },
      fontFamily: {
        display: ['"Saira Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Manrope Variable"', 'system-ui', 'sans-serif'],
      },
      screens: { nav: '1280px' },
    },
  },
  plugins: [
    // side-by-side hero: only when the screen is both wide and landscape
    ({ addVariant }) => addVariant('wide', '@media (min-width: 900px) and (min-aspect-ratio: 11/10)'),
  ],
};
