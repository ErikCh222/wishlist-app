import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function PrivacyPolicy() {
    const { t } = useTranslation();

    return (
        <div className="min-h-screen bg-white dark:bg-neutral-900 pt-20 pb-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto space-y-8 text-neutral-800 dark:text-neutral-200">
                <div className="border-b border-neutral-200 dark:border-neutral-700 pb-8">
                    <Link to="/" className="text-primary-600 hover:text-primary-500 mb-4 inline-block">
                        &larr; {t('common.back_to_home')}
                    </Link>
                    <h1 className="text-3xl font-bold">{t('privacy.title')}</h1>
                </div>

                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">{t('privacy.data_collection_title')}</h2>
                    <p>{t('privacy.data_collection_text')}</p>
                </section>

                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">{t('privacy.usage_title')}</h2>
                    <p>{t('privacy.usage_text')}</p>
                </section>

                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">{t('privacy.contact_title')}</h2>
                    <p>
                        {t('privacy.contact_text')} <a href="mailto:kontakt@efli.sk" className="text-primary-600 hover:text-primary-500">kontakt@efli.sk</a>
                    </p>
                </section>

                <section className="bg-neutral-50 dark:bg-neutral-800 p-6 rounded-lg text-sm text-neutral-500 dark:text-neutral-400 mt-8">
                    <p>{t('privacy.disclaimer')}</p>
                </section>
            </div>
        </div>
    );
}
