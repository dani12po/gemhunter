import type { Config } from 'tailwindcss';

/**
 * GEM HUNTER — Tailwind config
 * All colors reference the locked token palette in `src/styles/tokens.css`
 * via CSS variables (rgb channel format so `<alpha-value>` modifiers work).
 *
 * The `gem.*` namespace is a legacy alias kept during migration
 * (old pages use classes like `bg-gem-card`). It will be removed
 * at the end of the page redesign phases.
 */
const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        /* ── Semantic names (new — use these going forward) ── */
        gh: {
          bg: 'rgb(var(--gh-bg-rgb) / <alpha-value>)',
          surface: 'rgb(var(--gh-surface-rgb) / <alpha-value>)',
          card: 'rgb(var(--gh-card-rgb) / <alpha-value>)',
          'card-hover': 'rgb(var(--gh-card-hover-rgb) / <alpha-value>)',
          raised: 'rgb(var(--gh-raised-rgb) / <alpha-value>)',
          border: 'rgb(var(--gh-border-rgb) / <alpha-value>)',
          'border-subtle': 'rgb(var(--gh-border-subtle-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--gh-subtle-rgb) / <alpha-value>)',
          text: 'rgb(var(--gh-text-rgb) / <alpha-value>)',
          muted: 'rgb(var(--gh-muted-rgb) / <alpha-value>)',
          accent: 'rgb(var(--gh-amber-rgb) / <alpha-value>)',
          'accent-dim': 'rgb(var(--gh-amber-dim-rgb) / <alpha-value>)',
          positive: 'rgb(var(--gh-green-rgb) / <alpha-value>)',
          'positive-dim': 'rgb(var(--gh-green-dim-rgb) / <alpha-value>)',
          negative: 'rgb(var(--gh-red-rgb) / <alpha-value>)',
          'negative-dim': 'rgb(var(--gh-red-dim-rgb) / <alpha-value>)',
          info: 'rgb(var(--gh-blue-rgb) / <alpha-value>)',
          purple: 'rgb(var(--gh-purple-rgb) / <alpha-value>)',
          'sol-green': 'rgb(var(--gh-sol-green-rgb) / <alpha-value>)',
        },

        /* Convenience aliases (flat) — DESIGN_SPEC naming */
        surface: 'rgb(var(--gh-surface-rgb) / <alpha-value>)',
        raised: 'rgb(var(--gh-raised-rgb) / <alpha-value>)',
        subtle: 'rgb(var(--gh-subtle-rgb) / <alpha-value>)',
        muted: 'rgb(var(--gh-muted-rgb) / <alpha-value>)',
        accent: {
          DEFAULT: 'rgb(var(--gh-amber-rgb) / <alpha-value>)',
          dim: 'rgb(var(--gh-amber-dim-rgb) / <alpha-value>)',
        },
        positive: {
          DEFAULT: 'rgb(var(--gh-green-rgb) / <alpha-value>)',
          dim: 'rgb(var(--gh-green-dim-rgb) / <alpha-value>)',
        },
        negative: {
          DEFAULT: 'rgb(var(--gh-red-rgb) / <alpha-value>)',
          dim: 'rgb(var(--gh-red-dim-rgb) / <alpha-value>)',
        },
        info: 'rgb(var(--gh-blue-rgb) / <alpha-value>)',

        /* Solana network identity */
        network: {
          purple: 'rgb(var(--gh-purple-rgb) / <alpha-value>)',
          green: 'rgb(var(--gh-sol-green-rgb) / <alpha-value>)',
        },

        /* ── Legacy alias (gem.*) — kept during migration ── */
        gem: {
          bg: 'rgb(var(--gh-bg-rgb) / <alpha-value>)',
          surface: 'rgb(var(--gh-surface-rgb) / <alpha-value>)',
          card: 'rgb(var(--gh-card-rgb) / <alpha-value>)',
          'card-hover': 'rgb(var(--gh-card-hover-rgb) / <alpha-value>)',
          border: 'rgb(var(--gh-border-rgb) / <alpha-value>)',
          'border-subtle': 'rgb(var(--gh-border-subtle-rgb) / <alpha-value>)',
          amber: 'rgb(var(--gh-amber-rgb) / <alpha-value>)',
          'amber-dim': 'rgb(var(--gh-amber-dim-rgb) / <alpha-value>)',
          text: 'rgb(var(--gh-text-rgb) / <alpha-value>)',
          muted: 'rgb(var(--gh-muted-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--gh-subtle-rgb) / <alpha-value>)',
          green: 'rgb(var(--gh-green-rgb) / <alpha-value>)',
          'green-dim': 'rgb(var(--gh-green-dim-rgb) / <alpha-value>)',
          red: 'rgb(var(--gh-red-rgb) / <alpha-value>)',
          'red-dim': 'rgb(var(--gh-red-dim-rgb) / <alpha-value>)',
          blue: 'rgb(var(--gh-blue-rgb) / <alpha-value>)',
          purple: 'rgb(var(--gh-purple-rgb) / <alpha-value>)',
          'sol-green': 'rgb(var(--gh-sol-green-rgb) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        sm: '6px',
        md: '8px',
        lg: '12px',
        xl: '16px',
      },
      boxShadow: {
        modal: '0 8px 32px rgb(0 0 0 / 0.45)',
        overlay: '0 4px 16px rgb(0 0 0 / 0.3)',
        none: 'none',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
