import React from 'react';
import { inputStyles } from '../../styles/theme';

const Input = ({
    label,
    error,
    type = 'text',
    className = '',
    required = false,
    ...props
}) => {
    const inputClass = error ? inputStyles.error : inputStyles.base;

    return (
        <div className="mb-4">
            {label && (
                <label className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2">
                    {label} {required && <span className="text-error-600 dark:text-error-400">*</span>}
                </label>
            )}
            <input
                type={type}
                className={`w-full ${inputClass} ${className}`}
                required={required}
                {...props}
            />
            {error && (
                <p className="text-error-600 dark:text-error-400 text-sm mt-1">{error}</p>
            )}
        </div>
    );
};

export default Input;
