import React from 'react';
import { useTranslation } from 'react-i18next';

const LanguageSwitcher = () => {
    const { i18n } = useTranslation();

    const changeLanguage = (lng) => {
        i18n.changeLanguage(lng);
    };

    return (
        <div className="flex gap-2">
            <button
                onClick={() => changeLanguage('en')}
                className={`px-3 py-1 rounded ${i18n.language === 'en' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}`}
            >
                EN
            </button>
            <button
                onClick={() => changeLanguage('sk')}
                className={`px-3 py-1 rounded ${i18n.language === 'sk' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}`}
            >
                SK
            </button>
            <button
                onClick={() => changeLanguage('cz')}
                className={`px-3 py-1 rounded ${i18n.language === 'cz' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}`}
            >
                CZ
            </button>
        </div>
    );
};

export default LanguageSwitcher;
