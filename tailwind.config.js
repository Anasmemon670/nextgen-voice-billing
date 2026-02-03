/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        tech: ['Orbitron', 'Rajdhani', 'sans-serif'],
      },
      animation: {
        'pulse-glow': 'pulse-glow 1.5s ease-in-out infinite',
        'pulse-glow-emerald': 'pulse-glow-emerald 1.5s ease-in-out infinite',
        'ring-glow': 'ring-glow 2s ease-in-out infinite',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 20px 2px rgba(0, 212, 255, 0.6), 0 0 40px 4px rgba(138, 43, 226, 0.4)' },
          '50%': { boxShadow: '0 0 40px 8px rgba(0, 212, 255, 0.9), 0 0 60px 12px rgba(138, 43, 226, 0.6)' },
        },
        'pulse-glow-emerald': {
          '0%, 100%': { boxShadow: '0 0 20px 4px rgba(16, 185, 129, 0.6), 0 0 40px 8px rgba(16, 185, 129, 0.3)' },
          '50%': { boxShadow: '0 0 35px 10px rgba(16, 185, 129, 0.8), 0 0 60px 16px rgba(16, 185, 129, 0.4)' },
        },
        'ring-glow': {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.6' },
          '50%': { transform: 'scale(1.15)', opacity: '0.3' },
        },
      },
    },
  },
  plugins: [],
}
