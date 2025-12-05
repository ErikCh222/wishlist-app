import React from 'react';
import { buttonVariants, spacing, borderRadius } from '../../styles/theme';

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
    const sizeClasses = {
        sm: 'px-4 py-2 text-sm',
        md: 'px-6 py-3',
        lg: 'px-8 py-4 text-lg',
    };

    const baseClasses = `${buttonVariants[variant]} ${sizeClasses[size]} rounded-3xl inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`;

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
