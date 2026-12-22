import React from 'react';
import { cardStyles } from '../../styles/theme';

const Card = ({
    children,
    variant = 'base',
    className = '',
    onClick,
    onKeyDown,
    ...props
}) => {
    const baseClass = cardStyles[variant] || cardStyles.base;
    const isInteractive = typeof onClick === 'function';

    const handleKeyDown = (event) => {
        onKeyDown?.(event);
        if (isInteractive && !event.defaultPrevented && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            onClick(event);
        }
    };

    return (
        <div
            className={`${baseClass} ${className}`.trim()}
            onClick={onClick}
            onKeyDown={isInteractive || onKeyDown ? handleKeyDown : undefined}
            role={isInteractive ? 'button' : props.role}
            tabIndex={isInteractive ? 0 : props.tabIndex}
            {...props}
        >
            {children}
        </div>
    );
};

export default Card;
