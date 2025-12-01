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
                <label className="block text-gray-700 font-semibold mb-2">
                    {label} {required && <span className="text-red-600">*</span>}
                </label>
            )}
            <input
                type={type}
                className={`w-full ${inputClass} ${className}`}
                required={required}
                {...props}
            />
            {error && (
                <p className="text-red-600 text-sm mt-1">{error}</p>
            )}
        </div>
    );
};

export default Input;
