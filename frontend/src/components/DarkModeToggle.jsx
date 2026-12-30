import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { safeLocalStorage } from '../utils/storage';

const DarkModeToggle = () => {
    const { t } = useTranslation();
    const [isDark, setIsDark] = useState(() => {
        const saved = safeLocalStorage.get('darkMode');
        if (saved !== null) {
            return saved === 'true';
        }
        return true;
    });

    useEffect(() => {
        if (isDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        safeLocalStorage.set('darkMode', String(isDark));
    }, [isDark]);

    return (
        <button
            type="button"
            onClick={() => setIsDark((prev) => !prev)}
            className="p-2 rounded-xl hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
            aria-label={t('common.toggle_dark_mode')}
            aria-pressed={isDark}
        >
            {isDark ? (
                <svg className="w-5 h-5 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
            ) : (
                <svg className="w-5 h-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
            )}
        </button>
    );
};

export default DarkModeToggle;
