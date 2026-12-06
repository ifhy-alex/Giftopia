const channel = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: channel('--c-paper'),
        card: channel('--c-card'),
        ink: channel('--c-ink'),
        tomato: '#FF4B2B',
        mustard: '#FFC21A',
        cobalt: '#2B4BFF',
        mint: '#6FD9AE',
        bubble: '#FF9ECB',
        coal: '#1B1A17',
      },
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"Space Mono"', 'ui-monospace', 'monospace'],
        hand: ['Caveat', 'cursive'],
      },
      boxShadow: {
        'brut-sm': '2px 2px 0 0 rgb(var(--c-ink))',
        brut: '4px 4px 0 0 rgb(var(--c-ink))',
        'brut-lg': '6px 6px 0 0 rgb(var(--c-ink))',
        'brut-xl': '10px 10px 0 0 rgb(var(--c-ink))',
      },
      keyframes: {
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        wobble: {
          '0%, 100%': { transform: 'rotate(-4deg)' },
          '50%': { transform: 'rotate(4deg)' },
        },
        bob: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        stamp: {
          '0%': { opacity: '0', transform: 'scale(2.8) rotate(-20deg)' },
          '60%': { opacity: '1', transform: 'scale(0.9) rotate(-8deg)' },
          '100%': { opacity: '1', transform: 'scale(1) rotate(-8deg)' },
        },
        pop: {
          '0%': { opacity: '0', transform: 'scale(0.5)' },
          '70%': { opacity: '1', transform: 'scale(1.1)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(22px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        heartbeat: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.14)' },
        },
      },
      animation: {
        marquee: 'marquee 30s linear infinite',
        'spin-slow': 'spin-slow 22s linear infinite',
        wobble: 'wobble 2.6s ease-in-out infinite',
        bob: 'bob 3.2s ease-in-out infinite',
        stamp: 'stamp 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.2) both',
        pop: 'pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.3) both',
        rise: 'rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        heartbeat: 'heartbeat 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
