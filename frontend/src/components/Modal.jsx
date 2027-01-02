import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';

const Modal = ({ isOpen, onClose, title, maxWidthClass = 'max-w-md', children }) => {
    const { t } = useTranslation();
    const titleId = useId();
    const dialogRef = useRef(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        const previousActiveElement = document.activeElement;
        document.body.style.overflow = 'hidden';

        const rafId = window.requestAnimationFrame(() => {
            if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
                dialogRef.current.focus();
            }
        });

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onCloseRef.current?.();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            window.cancelAnimationFrame(rafId);
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
                previousActiveElement.focus();
            }
        };
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div
                className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
                onClick={onClose}
                aria-hidden="true"
            />

            <div className="flex items-center justify-center min-h-screen p-4">
                <div
                    ref={dialogRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby={title ? titleId : undefined}
                    tabIndex={-1}
                    className={`relative bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-xl ${maxWidthClass} w-full p-6 z-50 focus:outline-none`}
                >
                    <div className="flex justify-between items-center mb-4">
                        <h3
                            id={titleId}
                            className="text-2xl font-bold text-neutral-900 dark:text-neutral-50"
                        >
                            {title}
                        </h3>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label={t('common.close')}
                            className="p-1 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    <div>{children}</div>
                </div>
            </div>
        </div>
    );
};

export default Modal;
