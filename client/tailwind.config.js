/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace']
      },
      colors: {
        canvas: {
          light: '#fafaf9',
          dark: '#0f0f10'
        },
        surface: {
          light: '#ffffff',
          dark: '#161618'
        },
        subtle: {
          light: '#f4f4f5',
          dark: '#1e1e21'
        },
        line: {
          light: '#e7e5e4',
          dark: '#27272a'
        }
      }
    }
  },
  plugins: []
};
