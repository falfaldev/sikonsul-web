import type { Config } from 'tailwindcss';
import forms from '@tailwindcss/forms';
import tailwindcssAnimate from 'tailwindcss-animate';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // SiKonsul Liquid Glass Palette calibrated to logo.png (#007070 -> #009080 -> #30D080 -> #50E080)
        surface: 'rgba(255, 255, 255, 0.72)',
        'surface-solid': '#FFFFFF',
        'surface-secondary': '#EEF8F6',
        'on-surface': '#172E33',
        'on-surface-secondary': '#172E33',
        'on-surface-variant': '#516B70',
        outline: 'rgba(0, 144, 128, 0.15)',
        'outline-strong': 'rgba(0, 144, 128, 0.30)',
        'glass-tint': 'rgba(255, 255, 255, 0.66)',
        'glass-border': 'rgba(255, 255, 255, 0.78)',

        primary: {
          DEFAULT: '#008A7A',
          hover: '#007066',
          foreground: '#FFFFFF',
        },
        'on-primary': '#FFFFFF',
        'primary-blue': '#009080',
        'on-primary-blue': '#FFFFFF',
        'primary-container': '#E0F7F2',
        'on-primary-container': '#005A50',

        mint: '#30D080',
        'on-mint': '#053A2B',
        'mint-container': '#E2FBF0',
        'on-mint-container': '#06573E',

        lavender: '#7C6EE6',
        'on-lavender': '#FFFFFF',
        'lavender-container': '#EFEBFD',
        'on-lavender-container': '#43359B',

        coral: '#E06D7A',
        'on-coral': '#FFFFFF',
        'coral-container': '#FDECEF',
        'on-coral-container': '#8E2534',

        success: '#008A68',
        'on-success': '#FFFFFF',
        warning: '#9A6008',
        'on-warning': '#FFFFFF',
        error: '#B43C4B',
        'on-error': '#FFFFFF',

        // shadcn/ui semantic variables
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: '#30D080',
          foreground: '#053A2B',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
      },
      borderRadius: {
        sm: '10px',
        DEFAULT: '12px',
        md: '14px',
        lg: '16px',
        xl: '18px',
        '2xl': '20px',
        full: '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '16px',
        'gutter-lg': '24px',
        'gutter-xl': '32px',
        section: '48px',
        'page-margin': '24px',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
        headline: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
        title: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
        body: ['"Inter"', '"Plus Jakarta Sans"', 'sans-serif'],
        label: ['"Plus Jakarta Sans"', '"Inter"', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'monospace'],
      },
      fontSize: {
        'display-lg': ['44px', { lineHeight: '52px', letterSpacing: '-0.5px', fontWeight: '700' }],
        'display-lg-mobile': ['32px', { lineHeight: '40px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg': ['32px', { lineHeight: '40px', letterSpacing: '-0.25px', fontWeight: '700' }],
        'headline-lg-mobile': ['24px', { lineHeight: '32px', letterSpacing: '-0.2px', fontWeight: '700' }],
        'headline-md': ['22px', { lineHeight: '30px', letterSpacing: '-0.15px', fontWeight: '600' }],
        'headline-sm': ['18px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '600' }],
        'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '600' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0.1px', fontWeight: '600' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '600' }],
        'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '500' }],
      },
      boxShadow: {
        glass:
          '0 10px 30px -6px rgba(0, 112, 112, 0.09), 0 2px 10px -2px rgba(23, 46, 51, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
        'glass-lg':
          '0 18px 42px -10px rgba(0, 144, 128, 0.14), 0 4px 16px -4px rgba(23, 46, 51, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
        'glass-btn':
          '0 8px 20px -5px rgba(0, 144, 128, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.30)',
      },
      transitionDuration: {
        'state-change': '180ms',
        'surface-enter': '240ms',
        'surface-exit': '160ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
    },
  },
  plugins: [forms, tailwindcssAnimate],
};

export default config;
