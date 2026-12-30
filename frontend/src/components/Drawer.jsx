import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const Drawer = ({ isOpen, onClose, ariaLabel, children }) => {
    const { t } = useTranslation();
    const [isVisible, setIsVisible] = useState(false);
    const [shouldRender, setShouldRender] = useState(isOpen);
    const panelRef = useRef(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        let raf1 = 0;
        let raf2 = 0;
        let timer = 0;

        if (isOpen) {
            raf1 = window.requestAnimationFrame(() => {
                setShouldRender(true);
                raf2 = window.requestAnimationFrame(() => {
                    setIsVisible(true);
                    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
                        panelRef.current.focus();
                    }
                });
            });
        } else {
            raf1 = window.requestAnimationFrame(() => {
                setIsVisible(false);
            });
            timer = window.setTimeout(() => {
                setShouldRender(false);
            }, 300);
        }

        return () => {
            if (raf1) window.cancelAnimationFrame(raf1);
            if (raf2) window.cancelAnimationFrame(raf2);
            if (timer) window.clearTimeout(timer);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        const previousActiveElement = document.activeElement;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.stopPropagation();
                onCloseRef.current?.();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousActiveElement && typeof previousActiveElement.focus === 'function') {
                previousActiveElement.focus();
            }
        };
    }, [isOpen]);

    if (!shouldRender) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
            <div
                className={`fixed inset-0 bg-black transition-opacity duration-300 ease-in-out ${
                    isVisible ? 'bg-opacity-50' : 'bg-opacity-0'
                }`}
                onClick={onClose}
                aria-hidden="true"
            />

            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-label={ariaLabel || t('modals.auth.login_tab')}
                tabIndex={-1}
                className={`relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-neutral-50 dark:bg-neutral-800 rounded-t-2xl shadow-2xl p-6 transition-transform duration-300 ease-out transform focus:outline-none ${
                    isVisible ? 'translate-y-0' : 'translate-y-full'
                }`}
            >
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={t('common.close')}
                    className="absolute top-3 left-1/2 -translate-x-1/2 w-12 h-1.5 bg-neutral-300 dark:bg-neutral-600 rounded-full cursor-pointer"
                />
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={t('common.close')}
                    className="absolute top-3 right-4 p-1 rounded-lg text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>

                <div className="mt-6">
                    {children}
                </div>
            </div>
        </div>
    );
};

export default Drawer;
