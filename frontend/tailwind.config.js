/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    darkMode: 'class', // Enable dark mode with class strategy
    theme: {
        extend: {
            colors: {
                // Primary - Golden/Amber (from logo)
                primary: {
                    50: '#FFF9E6',
                    100: '#f5dea9ff',
                    200: '#FFE199',
                    300: '#FFD166',
                    400: '#FFC233',
                    500: '#F5A623', // Main logo color
                    600: '#E09000',
                    700: '#AD7000',
                    800: '#7A5000',
                    900: '#c58805ff',
                },
                // Neutral - Warm grays for minimalistic design
                neutral: {
                    50: '#FAFAF9',
                    100: '#F5F5F4',
                    200: '#E7E5E4',
                    300: '#D6D3D1',
                    400: '#A8A29E',
                    500: '#78716C',
                    600: '#57534E',
                    700: '#44403C',
                    800: '#312d2cff',
                    900: '#1C1917',
                },
                // Semantic colors
                success: {
                    50: '#F0FDF4',
                    100: '#DCFCE7',
                    500: '#22C55E',
                    600: '#16A34A',
                    700: '#15803D',
                },
                warning: {
                    50: '#FFF7ED',
                    100: '#FFEDD5',
                    500: '#F97316',
                    600: '#EA580C',
                    700: '#C2410C',
                },
                error: {
                    50: '#FEF2F2',
                    100: '#FEE2E2',
                    500: '#EF4444',
                    600: '#DC2626',
                    700: '#B91C1C',
                    900: '#1C1917',
                },
                info: {
                    50: '#F0FDFA',
                    100: '#CCFBF1',
                    500: '#14B8A6',
                    600: '#0D9488',
                    700: '#0F766E',
                },
            },
            backgroundColor: {
                // Surface colors for light/dark modes
                'surface': 'var(--surface)',
                'surface-elevated': 'var(--surface-elevated)',
            },
            textColor: {
                'primary': 'var(--text-primary)',
                'secondary': 'var(--text-secondary)',
                'tertiary': 'var(--text-tertiary)',
            },
        },
    },
    plugins: [],
}
