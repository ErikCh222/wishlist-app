import React from 'react';

const Modal = ({ isOpen, onClose, title, children }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
                onClick={onClose}
            ></div>

            {/* Modal */}
            <div className="flex items-center justify-center min-h-screen p-4">
                <div className="relative bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-xl max-w-md w-full p-6 z-50">
                    {/* Header */}
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">{title}</h3>
                        <button
                            onClick={onClose}
                            className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 text-2xl leading-none"
                        >
                            ×
                        </button>
                    </div>

                    {/* Content */}
                    <div>{children}</div>
                </div>
            </div>
        </div>
    );
};

export default Modal;
