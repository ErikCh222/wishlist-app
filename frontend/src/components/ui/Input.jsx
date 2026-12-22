import React, { useId } from 'react';
import { inputStyles } from '../../styles/theme';

const Input = ({
    id,
    label,
    error,
    type = 'text',
    className = '',
    containerClassName = 'mb-4',
    required = false,
    ...props
}) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const inputClass = error ? inputStyles.error : inputStyles.base;

    return (
        <div className={containerClassName}>
            {label && (
                <label
                    htmlFor={inputId}
                    className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2"
                >
                    {label} {required && <span className="text-error-600 dark:text-error-400">*</span>}
                </label>
            )}
            <input
                id={inputId}
                type={type}
                className={`w-full max-w-full min-w-0 ${inputClass} ${className}`.trim()}
                required={required}
                aria-invalid={Boolean(error) || undefined}
                aria-describedby={error ? errorId : undefined}
                {...props}
            />
            {error && (
                <p id={errorId} role="alert" className="text-error-600 dark:text-error-400 text-sm mt-1">
                    {error}
                </p>
            )}
        </div>
    );
};

export default Input;
