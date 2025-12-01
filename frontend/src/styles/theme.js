// Design system configuration
// Centralized place to define all colors, spacing, and styles

export const colors = {
    primary: {
        50: 'bg-blue-50',
        100: 'bg-blue-100',
        600: 'bg-blue-600',
        700: 'bg-blue-700',
        800: 'bg-blue-800',
    },
    secondary: {
        50: 'bg-indigo-50',
        100: 'bg-indigo-100',
        600: 'bg-indigo-600',
        700: 'bg-indigo-700',
    },
    success: {
        600: 'bg-green-600',
        700: 'bg-green-700',
    },
    danger: {
        50: 'bg-red-50',
        100: 'bg-red-100',
        400: 'border-red-400',
        600: 'bg-red-600',
        700: 'bg-red-700',
        text: 'text-red-700',
    },
    gray: {
        50: 'bg-gray-50',
        300: 'bg-gray-300',
        400: 'bg-gray-400',
        500: 'text-gray-500',
        600: 'text-gray-600',
        700: 'text-gray-700',
        900: 'text-gray-900',
    },
};

export const gradients = {
    bluePurple: 'bg-gradient-to-br from-blue-50 to-indigo-100',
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
    sm: 'rounded',
    md: 'rounded-lg',
    full: 'rounded-full',
};

// Button variants
export const buttonVariants = {
    primary: 'bg-blue-600 hover:bg-blue-700 text-white font-semibold transition',
    secondary: 'bg-gray-300 hover:bg-gray-400 text-gray-700 font-semibold transition',
    success: 'bg-green-600 hover:bg-green-700 text-white font-semibold transition',
    danger: 'bg-red-600 hover:bg-red-700 text-white font-semibold transition',
    outline: 'border border-gray-300 hover:bg-gray-50 text-gray-700 font-semibold transition',
};

// Input styles
export const inputStyles = {
    base: 'px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition',
    error: 'px-4 py-2 border border-red-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 transition',
};

// Card styles
export const cardStyles = {
    base: 'bg-white rounded-lg shadow-md',
    hover: 'bg-white rounded-lg shadow-md hover:shadow-xl transition transform hover:-translate-y-1',
    interactive: 'bg-white rounded-lg shadow-md hover:shadow-lg transition',
};

// Alert/Error styles
export const alertStyles = {
    error: 'p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg flex items-center gap-2',
    success: 'p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg flex items-center gap-2',
    info: 'p-4 bg-blue-100 border border-blue-400 text-blue-700 rounded-lg flex items-center gap-2',
};
