import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: '1rem',
      screens: {
        '2xl': '1480px',
      },
    },
    extend: {
      colors: {
        bg: {
          DEFAULT: '#0B0B0B',
          alt: '#101010',
          panel: '#151515',
          panelAlt: '#1A1A1A',
        },
        line: {
          DEFAULT: '#2A2A2A',
          strong: '#3A3A3A',
        },
        fg: {
          DEFAULT: '#F5F5F5',
          dim: '#A3A3A3',
          muted: '#6B6B6B',
        },
        accent: {
          amber: '#F5A524',
          green: '#22C55E',
          red: '#EF4444',
          blue: '#3B82F6',
        },
        background: '#0B0B0B',
        foreground: '#F5F5F5',
        border: '#2A2A2A',
        input: '#1A1A1A',
        ring: '#3A3A3A',
        primary: {
          DEFAULT: '#F5F5F5',
          foreground: '#0B0B0B',
        },
        secondary: {
          DEFAULT: '#1A1A1A',
          foreground: '#F5F5F5',
        },
        destructive: {
          DEFAULT: '#EF4444',
          foreground: '#F5F5F5',
        },
        muted: {
          DEFAULT: '#151515',
          foreground: '#A3A3A3',
        },
        card: {
          DEFAULT: '#101010',
          foreground: '#F5F5F5',
        },
        popover: {
          DEFAULT: '#0B0B0B',
          foreground: '#F5F5F5',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
      },
      borderRadius: {
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
        xl: '12px',
      },
      animation: {
        pulse: 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-up': 'slide-up 0.2s ease-out',
        'fade-in': 'fade-in 0.15s ease-out',
        shimmer: 'shimmer 2s linear infinite',
      },
      keyframes: {
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
