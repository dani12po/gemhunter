/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "#0a0a0f",
        surface: "#0f0d1a",
        card: "#1a1625",
        solana: {
          purple: "#9945ff",
          green: "#14f195",
        },
        gem: {
          bg:              '#1a1a1a',
          surface:         '#1e1e1e',
          card:            '#242424',
          'card-hover':    '#2e2e2e',
          border:          '#444444',
          'border-subtle': '#3a3a3a',
          amber:           '#f5a623',
          'amber-dim':     '#c7871c',
          text:            '#e8e8e8',
          muted:           '#aaaaaa',
          subtle:          '#777777',
          green:           '#5cb85c',
          'green-dim':     '#449944',
          red:             '#d9534f',
          'red-dim':       '#b03030',
          blue:            '#5b9bd5',
          purple:          '#9945ff',
          'sol-green':     '#14f195',
        },
      },
      fontFamily: {
        mono: ['Share Tech Mono', 'monospace'],
        sans: ['Trebuchet MS', 'Verdana', 'Geneva', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
