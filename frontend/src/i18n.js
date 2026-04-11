import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import Backend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';
import skTranslation from '../public/locales/sk/translation.json';
import czTranslation from '../public/locales/cz/translation.json';
import enTranslation from '../public/locales/en/translation.json';

const languageDetector = new LanguageDetector();

languageDetector.addDetector({
    name: 'domain',
    lookup(options) {
        const hostname = window.location.hostname;
        if (hostname.endsWith('.sk')) return 'sk';
        if (hostname.includes('localhost')) return 'sk';
        if (hostname.endsWith('.cz')) return 'cz';
        return undefined;
    },
});

i18n
    .use(Backend)
    .use(languageDetector)
    .use(initReactI18next)
    .init({
        fallbackLng: 'en',
        debug: true,
        supportedLngs: ['en', 'sk', 'cz'],
        partialBundledLanguages: true,
        resources: {
            sk: { translation: skTranslation },
            cz: { translation: czTranslation },
            en: { translation: enTranslation }
        },
        detection: {
            order: ['querystring', 'localStorage', 'domain', 'navigator', 'htmlTag'],
            caches: ['localStorage', 'cookie'],
        },
        interpolation: {
            escapeValue: false, // not needed for react as it escapes by default
        },
        backend: {
            loadPath: '/locales/{{lng}}/translation.json',
        },
    });

export default i18n;
