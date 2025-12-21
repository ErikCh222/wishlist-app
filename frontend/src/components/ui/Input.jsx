import React from 'react';
import { inputStyles } from '../../styles/theme';

const Input = ({
    label,
    error,
    type = 'text',
    className = '',
    containerClassName = 'mb-4',
    required = false,
    ...props
}) => {
    const inputClass = error ? inputStyles.error : inputStyles.base;
    const inputRef = React.useRef(null);

    const handleFocus = (e) => {
        if (props.onFocus) props.onFocus(e);
    };

    const handleBlur = (e) => {
        if (props.onBlur) props.onBlur(e);
    };

    return (
        <div className={containerClassName}>
            {label && (
                <label className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2">
                    {label} {required && <span className="text-error-600 dark:text-error-400">*</span>}
                </label>
            )}
            <input
                ref={inputRef}
                type={type}
                className={`w-full max-w-full min-w-0 ${inputClass} ${className}`}
                required={required}
                onFocus={handleFocus}
                onBlur={handleBlur}
                {...props}
            />
            {error && (
                <p className="text-error-600 dark:text-error-400 text-sm mt-1">{error}</p>
            )}
        </div>
    );
};

export default Input;
