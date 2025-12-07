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
    const inputRef = React.useRef(null);
    const [inputType, setInputType] = React.useState(type === 'date' && !props.value ? 'text' : type);

    const handleFocus = (e) => {
        if (type === 'date') setInputType('date');
        if (props.onFocus) props.onFocus(e);
    };

    const handleBlur = (e) => {
        if (type === 'date' && !e.target.value) setInputType('text');
        if (props.onBlur) props.onBlur(e);
    };

    // Update input type if external value changes (e.g. reset form)
    React.useEffect(() => {
        if (type === 'date' && props.value) {
            setInputType('date');
        } else if (type === 'date' && !props.value && document.activeElement !== inputRef.current) {
            // Only switch back to text if not focused
            setInputType('text');
        }
    }, [props.value, type]);

    return (
        <div className="mb-4">
            {label && (
                <label className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2">
                    {label} {required && <span className="text-error-600 dark:text-error-400">*</span>}
                </label>
            )}
            <input
                ref={inputRef}
                type={inputType}
                className={`w-full ${inputClass} ${className}`}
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
