// Design system configuration
// Centralized place to define all colors, spacing, and styles
// Using new golden/amber primary colors matching the logo

export const colors = {
    primary: {
        50: 'bg-primary-50',
        100: 'bg-primary-100',
        500: 'bg-primary-500',
        600: 'bg-primary-600',
        700: 'bg-primary-700',
        800: 'bg-primary-800',
    },
    neutral: {
        50: 'bg-neutral-50',
        100: 'bg-neutral-100',
        200: 'bg-neutral-200',
        300: 'bg-neutral-300',
        400: 'bg-neutral-400',
        500: 'text-neutral-500',
        600: 'text-neutral-600',
        700: 'text-neutral-700',
        800: 'bg-neutral-800',
        900: 'text-neutral-900',
    },
    success: {
        500: 'bg-success-500',
        600: 'bg-success-600',
        700: 'bg-success-700',
    },
    error: {
        50: 'bg-error-50',
        100: 'bg-error-100',
        400: 'border-error-400',
        500: 'bg-error-500',
        600: 'bg-error-600',
        700: 'bg-error-700',
        text: 'text-error-700',
    },
    warning: {
        500: 'bg-warning-500',
        600: 'bg-warning-600',
    },
    info: {
        500: 'bg-info-500',
        600: 'bg-info-600',
    },
};

export const gradients = {
    primary: 'bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800',
};

export const shadows = {
    sm: 'shadow-sm',
    md: 'shadow-md',
    lg: 'shadow-lg',
    xl: 'shadow-xl',
};

export const spacing = {
    xs: 'px-2 py-1',
    sm: 'px-4 py-2',
    md: 'px-6 py-3',
    lg: 'px-8 py-4',
};

export const borderRadius = {
    sm: 'rounded-xl',
    md: 'rounded-2xl',
    full: 'rounded-full',
};

// Button variants with dark mode support
export const buttonVariants = {
    primary: 'bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600 text-white font-semibold transition',
    secondary: 'bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-100 font-semibold transition',
    success: 'bg-success-600 hover:bg-success-700 dark:bg-success-500 dark:hover:bg-success-600 text-white font-semibold transition',
    danger: 'bg-error-600 hover:bg-error-700 dark:bg-error-500 dark:hover:bg-error-600 text-white font-semibold transition',
    outline: 'border border-neutral-300 dark:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold transition',
};

// Input styles with dark mode support
export const inputStyles = {
    base: 'px-4 py-2 border border-neutral-300 dark:border-neutral-400 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition',
    error: 'px-4 py-2 border border-error-400 dark:border-error-500 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-error-500 dark:focus:ring-error-400 transition',
};

// Card styles with dark mode support
export const cardStyles = {
    base: 'bg-neutral-200 dark:bg-neutral-800 rounded-xl shadow-md',
    hover: 'bg-neutral-200 dark:bg-neutral-800 rounded-xl shadow-md hover:shadow-xl transition transform hover:-translate-y-1',
    interactive: 'bg-neutral-200 dark:bg-neutral-800 rounded-xl shadow-md hover:shadow-lg transition',
};

// Alert/Error styles with dark mode support
export const alertStyles = {
    error: 'p-4 bg-error-100 dark:bg-error-900/30 border border-error-400 dark:border-error-600 text-error-700 dark:text-error-400 rounded-xl flex items-center gap-2',
    success: 'p-4 bg-success-100 dark:bg-success-900/30 border border-success-400 dark:border-success-600 text-success-700 dark:text-success-400 rounded-xl flex items-center gap-2',
    info: 'p-4 bg-info-100 dark:bg-info-900/30 border border-info-400 dark:border-info-600 text-info-700 dark:text-info-400 rounded-xl flex items-center gap-2',
};
