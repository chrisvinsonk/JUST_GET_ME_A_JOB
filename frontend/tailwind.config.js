/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Neo-Brutalist Design System
        nb: {
          yellow: '#ffe17c',   // Primary background / accent
          charcoal: '#171e19', // Background / dark surfaces
          sage: '#b7c6c2',     // Accent color
          white: '#ffffff',    // UI elements
          black: '#000000',    // Text / borders / shadows
          'gray-272727': '#272727', // Dark gray for connections/dividers
          'gray-f4f4f5': '#f4f4f5', // Light gray for problem cards
        },
      },
      fontFamily: {
        cabinet: ['"Cabinet Grotesk"', 'sans-serif'],
        satoshi: ['"Satoshi"', 'sans-serif'],
      },
      boxShadow: {
        'nb-standard': '4px 4px 0px 0px #000000',
        'nb-large': '8px 8px 0px 0px #000000',
        'nb-hover': '4px 4px 0px 0px #000000',
      },
      borderWidth: {
        '2': '2px',
      },
      borderRadius: {
        'nb': '0.75rem', // 12px max for buttons (geometric)
        'nb-card': '0.5rem',
      },
      backgroundImage: {
        'nb-dot-pattern': 'radial-gradient(#000000 1px, transparent 1px)',
      },
      backgroundSize: {
        'nb-dot': '32px 32px',
      },
      animation: {
        'marquee': 'marquee 30s linear infinite',
      },
      keyframes: {
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
    },
  },
  plugins: [],
}
