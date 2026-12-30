/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            // PowerBase colours (docs/DESIGN.md §2). Components use tokens only.
            // - `pb-*` are theme roles that switch between Night and Day (CSS variables in src/index.css).
            // - `honest-*` are the fixed HONEST palette values.
            // - `primary` and `surface` keep Roost's class names working, re-pointed at the HONEST palette.
            colors: {
                pb: {
                    bg: 'rgb(var(--pb-bg) / <alpha-value>)',
                    surface: 'rgb(var(--pb-surface) / <alpha-value>)',
                    raised: 'rgb(var(--pb-raised) / <alpha-value>)',
                    border: 'rgb(var(--pb-border) / <alpha-value>)',
                    text: 'rgb(var(--pb-text) / <alpha-value>)',
                    muted: 'rgb(var(--pb-muted) / <alpha-value>)',
                    accent: 'rgb(var(--pb-accent) / <alpha-value>)',
                    'on-accent': 'rgb(var(--pb-on-accent) / <alpha-value>)',
                    'accent-text': 'rgb(var(--pb-accent-text) / <alpha-value>)',
                    focus: 'rgb(var(--pb-focus) / <alpha-value>)',
                },
                honest: {
                    void: '#0e0e14',
                    'void-2': '#1a1a22',
                    'void-3': '#2a2a32',
                    'void-deep': '#08080c',
                    starlight: '#f5f3ef',
                    silver: '#b0b0b8',
                    gold: '#c1b38d',
                    'gold-metal-1': '#4f3921',
                    'gold-metal-2': '#958464',
                    'gold-metal-4': '#92805f',
                    'gold-deep': '#7a6542',
                    'gold-frontier': '#b78f65',
                    dust: '#ac976c',
                    emberwood: '#a2682c',
                    'nebula-glow': '#8b6fc0',
                    'nebula-haze': '#5a4a67',
                    'nebula-deep': '#2a1f3d',
                    'nebula-tint': '#b8a4e3',
                    'nebula-teal': '#2fa6c8',
                    'nebula-rose': '#e8708c',
                    amber: '#e07040',
                },
                // Roost's "primary" scale, now the HONEST gold scale. The values
                // differ per theme (src/index.css) so text and fills stay readable.
                primary: {
                    50: 'rgb(var(--color-primary-50-rgb) / <alpha-value>)',
                    100: 'rgb(var(--color-primary-100-rgb) / <alpha-value>)',
                    200: 'rgb(var(--color-primary-200-rgb) / <alpha-value>)',
                    300: 'rgb(var(--color-primary-300-rgb) / <alpha-value>)',
                    400: 'rgb(var(--color-primary-400-rgb) / <alpha-value>)',
                    500: 'rgb(var(--color-primary-500-rgb) / <alpha-value>)',
                    600: 'rgb(var(--color-primary-600-rgb) / <alpha-value>)',
                    700: 'rgb(var(--color-primary-700-rgb) / <alpha-value>)',
                    800: 'rgb(var(--color-primary-800-rgb) / <alpha-value>)',
                    900: 'rgb(var(--color-primary-900-rgb) / <alpha-value>)',
                    950: 'rgb(var(--color-primary-950-rgb) / <alpha-value>)',
                },
                // Roost's neutral scale, now warm Day neutrals (50–400) and HONEST void (700–950).
                surface: {
                    50: '#f5f3ef',
                    100: '#ece9e2',
                    200: '#e4dfd4',
                    300: '#cfcac0',
                    400: '#b0b0b8',
                    500: '#6b6a72',
                    600: '#4a4952',
                    700: '#34343c',
                    800: '#2a2a32',
                    900: '#1a1a22',
                    950: '#0e0e14',
                },
                // Roost's admin screens use Tailwind's "gray"; point it at the same warm scale.
                gray: {
                    50: '#f5f3ef',
                    100: '#ece9e2',
                    200: '#e4dfd4',
                    300: '#cfcac0',
                    400: '#b0b0b8',
                    500: '#6b6a72',
                    600: '#4a4952',
                    700: '#34343c',
                    800: '#2a2a32',
                    900: '#1a1a22',
                    950: '#0e0e14',
                },
                // Never pure white (docs/DESIGN.md §2.2).
                white: '#fbfaf7',
                // Reactions keep their own small accents, inside the HONEST range.
                accent: {
                    fire: '#e07040',
                    love: '#e8708c',
                    clap: '#c1b38d',
                    think: '#8b6fc0',
                },
                // Status colours
                success: '#7fb685',
                warning: '#e8a040',
                error: '#d9675b',
                danger: '#d9675b',
                info: '#2fa6c8',
            },
            // Typography (docs/DESIGN.md §3)
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
                display: ['"Bodoni Moda"', '"Bodoni 72"', 'Didot', 'Georgia', 'serif'],
                narrow: ['"Archivo Narrow"', '"Arial Narrow"', 'Inter', 'sans-serif'],
                mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
            },
            letterSpacing: {
                eyebrow: '0.18em',
                button: '0.06em',
            },
            // Motion tokens (docs/DESIGN.md §7.3)
            transitionTimingFunction: {
                'out-expo': 'cubic-bezier(0.19, 1, 0.22, 1)',
                'out-soft': 'cubic-bezier(0.33, 1, 0.68, 1)',
                'in-out-honest': 'cubic-bezier(0.65, 0, 0.35, 1)',
            },
            transitionDuration: {
                120: '120ms',
                420: '420ms',
                700: '700ms',
                1400: '1400ms',
            },
            // Spacing scale extensions
            spacing: {
                '18': '4.5rem',
                '88': '22rem',
                '128': '32rem',
            },
            // Border radius
            borderRadius: {
                '4xl': '2rem',
            },
            // Box shadows
            boxShadow: {
                'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 10px 20px -2px rgba(0, 0, 0, 0.04)',
                'card': '0 0 0 1px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.1)',
                'elevated': '0 10px 40px -10px rgba(0, 0, 0, 0.2)',
                'soft-dark': '0 2px 15px -3px rgba(0, 0, 0, 0.3), 0 10px 20px -2px rgba(0, 0, 0, 0.2)',
                'card-dark': '0 0 0 1px rgba(255, 255, 255, 0.05), 0 1px 3px rgba(0, 0, 0, 0.3)',
                'elevated-dark': '0 10px 40px -10px rgba(0, 0, 0, 0.5)',
                // Only gold elements glow (docs/DESIGN.md §4)
                'glow-gold': '0 0 24px -4px rgba(193, 179, 141, 0.35)',
                'glow-gold-strong': '0 0 40px -6px rgba(193, 179, 141, 0.55)',
            },
            // Custom animations
            animation: {
                'fade-in': 'fadeIn 0.2s ease-out',
                'slide-up': 'slideUp 0.3s ease-out',
                'slide-down': 'slideDown 0.3s ease-out',
                'scale-in': 'scaleIn 0.2s ease-out',
                'pulse-soft': 'pulseSoft 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
                'slide-in-right': 'slideInRight 0.25s ease-out',
                'sheen': 'sheen 2.4s cubic-bezier(0.65, 0, 0.35, 1) infinite',
                'flicker': 'flicker 1.6s ease-in-out infinite',
                'pulse-dot': 'pulseDot 2s ease-in-out infinite',
            },
            keyframes: {
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
                slideUp: {
                    '0%': { opacity: '0', transform: 'translateY(10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                slideDown: {
                    '0%': { opacity: '0', transform: 'translateY(-10px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                scaleIn: {
                    '0%': { opacity: '0', transform: 'scale(0.95)' },
                    '100%': { opacity: '1', transform: 'scale(1)' },
                },
                pulseSoft: {
                    '0%, 100%': { opacity: '1' },
                    '50%': { opacity: '0.7' },
                },
                slideInRight: {
                    '0%': { transform: 'translateX(100%)' },
                    '100%': { transform: 'translateX(0)' },
                },
                sheen: {
                    '0%': { transform: 'translateX(-120%)' },
                    '60%, 100%': { transform: 'translateX(220%)' },
                },
                flicker: {
                    '0%, 100%': { transform: 'scale(1) rotate(-2deg)' },
                    '50%': { transform: 'scale(1.06) rotate(2deg)' },
                },
                pulseDot: {
                    '0%, 100%': { opacity: '1', transform: 'scale(1)' },
                    '50%': { opacity: '0.55', transform: 'scale(0.85)' },
                },
            },
            // Container sizes
            maxWidth: {
                '8xl': '88rem',
                '9xl': '96rem',
                // The one page width, gutters included (src/ui/Page.tsx)
                page: 'clamp(80rem, 72vw, 100rem)',
            },
            gridTemplateColumns: {
                rail: 'minmax(0, 1fr) var(--pb-rail)',
            },
        },
    },
    plugins: [],
};
