/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'deep-blue': '#0a1628',
        'ocean-blue': '#1a2942',
        'trench-blue': '#162238',
      }
    },
  },
  plugins: [],
}