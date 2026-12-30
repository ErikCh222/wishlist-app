// Shared component class presets with light/dark mode support.

export const buttonVariants = {
    primary: 'bg-primary-600 hover:bg-primary-700 dark:bg-primary-500 dark:hover:bg-primary-600 text-white font-semibold transition',
    secondary: 'bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-neutral-900 dark:text-neutral-100 font-semibold transition',
    success: 'bg-success-600 hover:bg-success-700 dark:bg-success-500 dark:hover:bg-success-600 text-white font-semibold transition',
    danger: 'bg-error-600 hover:bg-error-700 dark:bg-error-500 dark:hover:bg-error-600 text-white font-semibold transition',
    outline: 'border border-neutral-300 dark:border-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 font-semibold transition',
    ghost: 'bg-transparent hover:bg-neutral-200/70 dark:hover:bg-neutral-700/70 text-neutral-700 dark:text-neutral-300 font-semibold transition',
};

export const inputStyles = {
    base: 'px-4 py-2 border border-neutral-300 dark:border-neutral-400 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition',
    error: 'px-4 py-2 border border-error-400 dark:border-error-500 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-xl focus:outline-none focus:ring-2 focus:ring-error-500 dark:focus:ring-error-400 transition',
};

export const cardStyles = {
    base: 'bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md',
    hover: 'bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md hover:shadow-xl transition transform hover:-translate-y-1',
    interactive: 'bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md hover:shadow-lg transition',
};

export const alertStyles = {
    error: 'p-4 bg-error-100 dark:bg-error-900/30 border border-error-400 dark:border-error-600 text-error-700 dark:text-error-400 rounded-xl flex items-center gap-2',
    success: 'p-4 bg-success-100 dark:bg-success-900/30 border border-success-400 dark:border-success-600 text-success-700 dark:text-success-400 rounded-xl flex items-center gap-2',
    info: 'p-4 bg-info-100 dark:bg-info-900/30 border border-info-400 dark:border-info-600 text-info-700 dark:text-info-400 rounded-xl flex items-center gap-2',
};
