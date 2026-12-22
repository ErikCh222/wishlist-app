import React from 'react';
import { buttonVariants } from '../../styles/theme';

const sizeClasses = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3',
    lg: 'px-8 py-4 text-lg',
};

const Button = ({
    children,
    variant = 'primary',
    size = 'md',
    type = 'button',
    disabled = false,
    onClick,
    className = '',
    icon,
    ...props
}) => {
    const variantClass = buttonVariants[variant] || buttonVariants.primary;
    const sizeClass = sizeClasses[size] || sizeClasses.md;
    const baseClasses = `${variantClass} ${sizeClass} rounded-3xl inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`.trim();

    return (
        <button
            type={type}
            disabled={disabled}
            onClick={onClick}
            className={baseClasses}
            {...props}
        >
            {icon && <span>{icon}</span>}
            {children}
        </button>
    );
};

export default Button;
