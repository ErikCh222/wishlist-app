import React from 'react';
import { cardStyles } from '../../styles/theme';

const Card = ({
    children,
    variant = 'base',
    className = '',
    onClick,
    ...props
}) => {
    const baseClass = cardStyles[variant] || cardStyles.base;

    return (
        <div
            className={`${baseClass} ${className}`}
            onClick={onClick}
            {...props}
        >
            {children}
        </div>
    );
};

export default Card;
