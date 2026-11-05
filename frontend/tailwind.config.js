/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        aquifer: {
          dark: '#0f172a',
          card: '#1e293b',
          border: '#334155',
          safe: '#10b981',
          warning: '#f59e0b',
          critical: '#ef4444',
          accent: '#06b6d4',
        }
      }
    },
  },
  plugins: [],
}
