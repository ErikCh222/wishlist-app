import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/ui';
import LanguageSwitcher from '../components/LanguageSwitcher';
import DarkModeToggle from '../components/DarkModeToggle';

const LandingPage = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        document.title = 'efli';
    }, []);

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 via-neutral-50 to-primary-100 dark:from-neutral-900 dark:via-neutral-800 dark:to-neutral-900 flex items-center justify-center px-4 relative">
            <div className="absolute top-4 right-4 flex gap-2">
                <DarkModeToggle />
                <LanguageSwitcher />
            </div>
            <div className="max-w-4xl mx-auto text-center">
                {/* Logo */}
                <div className="mb-8">
                    <img
                        src="/efli_logo.png"
                        alt="efli - Wishlist App Logo"
                        className="w-32 h-32 mx-auto object-contain dark:hidden"
                    />
                    <img
                        src="/efli_logo_dark_mode.png"
                        alt="efli - Wishlist App Logo"
                        className="w-32 h-32 mx-auto object-contain hidden dark:block"
                    />
                </div>

                {/* Hero Section */}
                <h1 className="text-5xl md:text-6xl font-bold mb-6">
                    <span className="bg-gradient-to-r from-primary-500 to-primary-600 bg-clip-text text-transparent">{t('landing.title')}</span>
                    <br />
                    {t('landing.subtitle')}
                </h1>

                <p className="text-xl text-neutral-600 dark:text-neutral-300 mb-12 max-w-2xl mx-auto leading-relaxed">
                    {t('landing.description')}
                </p>

                {/* Single CTA */}
                <div className="mb-12">
                    <Button
                        variant="primary"
                        size="lg"
                        onClick={() => navigate('/dashboard')}
                        className="px-12 py-4 text-lg shadow-xl hover:shadow-2xl transform hover:scale-105 transition-all"
                    >
                        {t('landing.cta')}
                    </Button>
                </div>

                {/* Features Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16">
                    <div className="bg-neutral-100 dark:bg-neutral-800 p-6 rounded-3xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <svg aria-hidden="true" className="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50 mb-2">{t('landing.features.organization.title')}</h3>
                        <p className="text-neutral-600 dark:text-neutral-400 text-sm">
                            {t('landing.features.organization.description')}
                        </p>
                    </div>

                    <div className="bg-neutral-100 dark:bg-neutral-800 p-6 rounded-3xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <svg aria-hidden="true" className="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50 mb-2">{t('landing.features.share.title')}</h3>
                        <p className="text-neutral-600 dark:text-neutral-400 text-sm">
                            {t('landing.features.share.description')}
                        </p>
                    </div>

                    <div className="bg-neutral-100 dark:bg-neutral-800 p-6 rounded-3xl shadow-lg hover:shadow-xl transition">
                        <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <svg aria-hidden="true" className="w-6 h-6 text-primary-600 dark:text-primary-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-neutral-900 dark:text-neutral-50 mb-2">{t('landing.features.fast.title')}</h3>
                        <p className="text-neutral-600 dark:text-neutral-400 text-sm">
                            {t('landing.features.fast.description')}
                        </p>
                    </div>
                </div>

                {/* Footer */}
                <div className="mt-16 text-sm text-neutral-500 dark:text-neutral-400 pb-12">
                    {t('landing.footer.text')}{' '}
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-semibold"
                    >
                        {t('landing.footer.signin')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default LandingPage;
