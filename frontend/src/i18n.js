import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import enTranslation from './locales/en.json';
import skTranslation from './locales/sk.json';
import csTranslation from './locales/cs.json';
import { safeLocalStorage } from './utils/storage';

const I18N_STORAGE_KEY = 'i18nextLng';

// Migrate legacy non-ISO 'cz' language code stored by older app versions to ISO 639-1 'cs'.
const storedLanguage = safeLocalStorage.get(I18N_STORAGE_KEY);
if (storedLanguage && storedLanguage.toLowerCase().startsWith('cz')) {
    safeLocalStorage.set(I18N_STORAGE_KEY, 'cs');
}

const languageDetector = new LanguageDetector();

languageDetector.addDetector({
    name: 'domain',
    lookup() {
        if (typeof window === 'undefined') return undefined;
        const hostname = window.location.hostname.toLowerCase();
        if (hostname.endsWith('.sk')) return 'sk';
        if (hostname.endsWith('.cz')) return 'cs';
        return undefined;
    },
});

const syncDocumentLanguage = (lng) => {
    if (typeof document !== 'undefined' && lng) {
        document.documentElement.lang = lng.split('-')[0];
    }
};

i18n
    .use(languageDetector)
    .use(initReactI18next)
    .init({
        fallbackLng: 'en',
        debug: false,
        supportedLngs: ['en', 'sk', 'cs'],
        load: 'languageOnly',
        nonExplicitSupportedLngs: true,
        resources: {
            en: { translation: enTranslation },
            sk: { translation: skTranslation },
            cs: { translation: csTranslation },
        },
        detection: {
            order: ['querystring', 'localStorage', 'domain', 'navigator', 'htmlTag'],
            caches: ['localStorage'],
            convertDetectedLanguage: (lng) =>
                typeof lng === 'string' && lng.toLowerCase().startsWith('cz') ? 'cs' : lng,
        },
        interpolation: {
            escapeValue: false,
        },
    });

syncDocumentLanguage(i18n.resolvedLanguage || i18n.language || 'en');
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
