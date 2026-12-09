import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        page: 'var(--bg-page)',
        pageAlt: 'var(--bg-page-alt)',
        surface: 'var(--bg-surface)',
        surfaceSoft: 'var(--bg-surface-soft)',
        borderSoft: 'var(--border-soft)',
        nav: {
          DEFAULT: 'var(--nav-bg)',
          hover: 'var(--nav-bg-hover)',
          text: 'var(--nav-text)',
          muted: 'var(--nav-text-muted)',
          border: 'var(--nav-border)',
        },
        emergency: {
          DEFAULT: 'var(--emergency)',
          dark: 'var(--emergency-dark)',
          light: 'var(--emergency-light)',
          border: 'var(--emergency-border)',
        },
        care: {
          DEFAULT: 'var(--care)',
          bright: 'var(--care-bright)',
          dark: 'var(--care-dark)',
          light: 'var(--care-light)',
          border: 'var(--care-border)',
        },
        info: {
          DEFAULT: 'var(--info)',
          light: 'var(--info-light)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          light: 'var(--warning-light)',
        },
        strong: 'var(--text-strong)',
        body: 'var(--text-body)',
        muted: 'var(--text-muted)',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Noto Sans Devanagari"', 'sans-serif'],
        sans: ['"DM Sans"', '"Noto Sans Devanagari"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        best: 'var(--shadow-best)',
      },
    },
  },
  plugins: [],
};

export default config;
