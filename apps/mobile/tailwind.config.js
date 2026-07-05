/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: '#0F172A',
        surface: '#1E293B',
        primary: '#10B981', // Emerald 500
        primaryDark: '#059669', // Emerald 600
        accent: '#F59E0B', // Amber 500
        text: '#F8FAFC', // Slate 50
        textMuted: '#94A3B8', // Slate 400
        border: '#334155', // Slate 700
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
