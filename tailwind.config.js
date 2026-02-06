/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0a0a0a',
        sidebar: '#111111',
        accent: '#3b82f6',
      }
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}