import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import FeedbackModal from './FeedbackModal';

const FeedbackButton = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const location = useLocation();
    const [isOpen, setIsOpen] = useState(false);
    const [isVisible, setIsVisible] = useState(true);
    const lastScrollY = useRef(0);

    // Hide on list detail pages to avoid conflict with floating Add Item button
    const isListDetailPage = location.pathname.includes('/list/');

    useEffect(() => {
        const handleScroll = () => {
            const currentScrollY = window.scrollY;

            // Show button if scrolling up or at the bottom of the page
            if (currentScrollY < lastScrollY.current || (window.innerHeight + window.scrollY) >= document.body.offsetHeight) {
                setIsVisible(true);
            } else if (currentScrollY > 100 && currentScrollY > lastScrollY.current) {
                // Hide button if scrolling down and not at the top
                setIsVisible(false);
            }

            lastScrollY.current = currentScrollY;
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Early returns AFTER all hooks are called
    if (isListDetailPage) return null;
    if (!user) return null;

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className={`fixed bottom-6 right-6 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 shadow-lg rounded-full px-4 py-3 flex items-center gap-2 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-all duration-300 hover:scale-105 z-40 border border-neutral-200 dark:border-neutral-400 font-medium ${isVisible ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'
                    }`}
            >
                <svg className="w-5 h-5 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                </svg>
                {t('feedback.button')}
            </button>

            <FeedbackModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </>
    );
};

export default FeedbackButton;
