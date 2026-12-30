import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const LANGUAGES = [
    { code: 'en', badge: 'EN', label: 'English' },
    { code: 'sk', badge: 'SK', label: 'Slovenčina' },
    { code: 'cs', badge: 'CS', label: 'Čeština' },
];

const resolveLanguageCode = (rawLanguage) => {
    if (typeof rawLanguage !== 'string' || !rawLanguage) return 'en';
    const base = rawLanguage.toLowerCase().split('-')[0];
    if (base === 'cz') return 'cs';
    return LANGUAGES.some((lang) => lang.code === base) ? base : 'en';
};

const LanguageSwitcher = () => {
    const { i18n, t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    const activeCode = resolveLanguageCode(i18n.resolvedLanguage || i18n.language);
    const currentLanguage = LANGUAGES.find((lang) => lang.code === activeCode) || LANGUAGES[0];

    const changeLanguage = (lng) => {
        i18n.changeLanguage(lng);
        setIsOpen(false);
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={t('common.select_language')}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 text-sm font-semibold transition-colors hover:bg-neutral-200 dark:hover:bg-neutral-700"
            >
                <span>{currentLanguage.badge}</span>
                <svg
                    className={`w-4 h-4 text-neutral-500 dark:text-neutral-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
            </button>

            {isOpen && (
                <div
                    role="listbox"
                    aria-label={t('common.select_language')}
                    className="absolute right-0 mt-2 w-40 bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-lg border border-neutral-200 dark:border-neutral-600 py-1 z-50 animate-fadeIn"
                >
                    {LANGUAGES.map((lang) => {
                        const isSelected = activeCode === lang.code;
                        return (
                            <button
                                key={lang.code}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => changeLanguage(lang.code)}
                                className={`w-full text-left px-4 py-2 text-sm flex items-center justify-between transition-colors ${
                                    isSelected
                                        ? 'bg-primary-100/80 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 font-semibold'
                                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-700'
                                }`}
                            >
                                <span>{lang.label}</span>
                                <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                                    {lang.badge}
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default LanguageSwitcher;
