/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        correct: 'rgb(var(--c-correct) / <alpha-value>)',
        present: 'rgb(var(--c-present) / <alpha-value>)',
        absent: 'rgb(var(--c-absent) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
