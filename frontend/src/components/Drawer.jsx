import React, { useEffect, useState } from 'react';

const Drawer = ({ isOpen, onClose, children }) => {
    const [isVisible, setIsVisible] = useState(false);
    const [shouldRender, setShouldRender] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setShouldRender(true);
            // Small timeout to allow render before transitioning
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    setIsVisible(true);
                });
            });
        } else {
            setIsVisible(false);
            // Wait for transition to finish before unmounting
            const timer = setTimeout(() => setShouldRender(false), 300);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    if (!shouldRender) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
            {/* Backdrop */}
            <div
                className={`fixed inset-0 bg-black transition-opacity duration-300 ease-in-out ${isVisible ? 'bg-opacity-50' : 'bg-opacity-0'
                    }`}
                onClick={onClose}
                aria-hidden="true"
            ></div>

            {/* Drawer Panel */}
            <div
                className={`relative w-full max-w-lg bg-neutral-50 dark:bg-neutral-800 rounded-t-2xl shadow-2xl p-6 transition-transform duration-300 ease-out transform ${isVisible ? 'translate-y-0' : 'translate-y-full'
                    }`}
                role="dialog"
                aria-modal="true"
            >
                {/* Drag Handle */}
                <div className="absolute top-3 left-1/2 transform -translate-x-1/2 w-12 h-1.5 bg-gray-300 dark:bg-neutral-600 rounded-full cursor-pointer" onClick={onClose} />

                {/* Close Button (Optional, can rely on backdrop/handle)
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 text-2xl leading-none"
                    aria-label="Close"
                >
                    ×
                </button> */}

                {/* Content */}
                <div className="mt-6">
                    {children}
                </div>
            </div>
        </div>
    );
};

export default Drawer;
