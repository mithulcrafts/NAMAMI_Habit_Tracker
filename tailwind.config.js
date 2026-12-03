import forms from '@tailwindcss/forms'

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,jsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        display: ['Barlow Condensed', 'Oswald', 'Arial Narrow', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        brand: {
          50: 'var(--accent)',
          100: 'var(--accent)',
          200: 'var(--accent)',
          300: 'var(--accent)',
          400: 'var(--accent-hover)',
          500: 'var(--accent)',
          600: 'var(--accent-hover)',
          700: 'var(--accent-hover)',
          800: 'var(--accent)',
          900: 'var(--accent)',
        },
        ink: 'var(--bg-primary)',
        card: 'var(--bg-raised)',
        accent: 'var(--accent)',
      },
      backgroundColor: {
        'slate-950': 'var(--bg-primary)',
        'slate-900': 'var(--bg-raised)',
        'slate-800': 'var(--bg-raised)',
      },
      textColor: {
        'white': 'var(--text-primary)',
        'slate-50': 'var(--text-primary)',
        'slate-100': 'var(--text-primary)',
        'slate-200': 'var(--text-primary)',
        'slate-300': 'var(--text-secondary)',
        'slate-400': 'var(--text-secondary)',
        'slate-500': 'var(--text-tertiary)',
      },
      borderColor: {
        'white/5': 'var(--border-subtle)',
        'white/10': 'var(--border-color)',
      },
    },
  },
  plugins: [forms],
}
