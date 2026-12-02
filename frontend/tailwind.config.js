/** @type {import('tailwindcss').Config} */
const v = name => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        bg:       v('bg'),
        surface:  v('surface'),
        raised:   v('raised'),
        line:     v('line'),
        ink:      v('ink'),
        muted:    v('muted'),
        faint:    v('faint'),
        accent:   v('accent'),
        ok:       v('ok'),
        warn:     v('warn'),
        alert:    v('alert'),
        danger:   v('danger'),
      },
      borderRadius: {
        tile: '20px',
      },
      boxShadow: {
        tile: '0 1px 0 0 rgb(255 255 255 / 0.04) inset, 0 20px 40px -24px rgb(0 0 0 / 0.6)',
        glow: '0 0 0 1px rgb(var(--accent) / 0.35), 0 8px 30px -6px rgb(var(--accent) / 0.45)',
      },
      keyframes: {
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        ping2:   { '75%, 100%': { transform: 'scale(2.4)', opacity: '0' } },
        sweep:   { to: { transform: 'rotate(360deg)' } },
        indet:   { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(250%)' } },
      },
      animation: {
        shimmer: 'shimmer 1.6s infinite',
        ping2:   'ping2 2s cubic-bezier(0, 0, 0.2, 1) infinite',
        sweep:   'sweep 4s linear infinite',
        indet:   'indet 1.4s cubic-bezier(0.65, 0, 0.35, 1) infinite',
      },
    },
  },
  plugins: [],
}
