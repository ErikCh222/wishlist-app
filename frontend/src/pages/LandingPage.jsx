import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/ui';
import LanguageSwitcher from '../components/LanguageSwitcher';
import DarkModeToggle from '../components/DarkModeToggle';
import { useAuth } from '../context/AuthContext';

const LandingPage = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { user } = useAuth();

    return (
        <>
            <title>{`efli - ${t('landing.title')}`}</title>
            <meta name="description" content={t('landing.description')} />
            <meta property="og:title" content={`efli - ${t('landing.title')}`} />
            <meta property="og:description" content={t('landing.description')} />
            <meta name="twitter:title" content={`efli - ${t('landing.title')}`} />
            <meta name="twitter:description" content={t('landing.description')} />

            <div className="min-h-screen relative overflow-hidden bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50">
                {/* Premium Glow Background - Focused on Content */}

                {/* Navbar/Controls */}
                <div className="absolute top-6 right-6 flex gap-3 z-50">
                    <DarkModeToggle />
                    <LanguageSwitcher />
                </div>

                <div className="container mx-auto px-6 relative z-10 pt-8 md:pt-12 pb-8 md:pb-12">
                    <div className="max-w-5xl mx-auto text-center">
                        {/* Logo */}
                        <div className="mb-6">
                            <img
                                src="/efli_logo.png"
                                alt="efli - Wishlist App Logo"
                                className="w-24 h-24 md:w-28 md:h-28 mx-auto object-contain dark:hidden transform hover:scale-105 transition-transform duration-300"
                            />
                            <img
                                src="/efli_logo_dark_mode.png"
                                alt="efli - Wishlist App Logo"
                                className="w-24 h-24 md:w-28 md:h-28 mx-auto object-contain hidden dark:block transform hover:scale-105 transition-transform duration-300"
                            />
                        </div>

                        {/* Hero Section */}
                        <div>
                            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold mb-6 tracking-tight leading-tight relative z-10">
                                <span className="bg-gradient-to-r from-primary-500 to-primary-600 bg-clip-text text-transparent">
                                    {t('landing.title')}
                                </span>
                            </h1>
                        </div>

                        <p className="text-lg md:text-xl lg:text-2xl font-bold mb-8 md:mb-10 text-center max-w-2xl mx-auto text-neutral-800 dark:text-neutral-100">
                            {t('landing.subtitle')}
                        </p>


                        {/* CTA */}
                        <div className="mb-10">
                            <Button
                                variant="primary"
                                size="lg"
                                onClick={() => navigate('/dashboard')}
                                className="px-8 py-3.5 md:px-10 md:py-4 text-lg md:text-xl font-bold rounded-full shadow-xl hover:shadow-2xl shadow-primary-500/20 hover:shadow-primary-500/40 transform hover:scale-105 transition-all duration-300 ring-2 ring-primary-500/50 hover:ring-primary-500"
                            >
                                {t('landing.cta')}
                            </Button>
                        </div>

                        <p className="text-base md:text-lg lg:text-xl text-neutral-600 dark:text-neutral-300 mb-8 max-w-2xl mx-auto leading-relaxed">
                            {t('landing.description')}
                        </p>


                        {/* How It Works - Replaces Features for cleaner UI */}
                        <div className="mb-20 mt-10">
                            <h2 className="text-2xl md:text-4xl font-bold mb-10 text-center text-neutral-800 dark:text-neutral-100">
                                {t('landing.howItWorks.title')}
                            </h2>

                            <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-12 md:gap-8 max-w-6xl mx-auto px-4">
                                {/* Desktop Connecting Line */}
                                <div className="hidden md:block absolute top-8 left-16 right-16 h-1 bg-gradient-to-r from-primary-200 via-primary-400 to-primary-200 dark:from-primary-900 dark:via-primary-700 dark:to-primary-900 rounded-full opacity-30 -z-0"></div>

                                {/* Mobile Connecting Line (Vertical) */}
                                <div className="md:hidden absolute left-8 top-8 bottom-8 w-1 bg-gradient-to-b from-primary-200 via-primary-400 to-primary-200 dark:from-primary-900 dark:via-primary-700 dark:to-primary-900 rounded-full opacity-30 -z-0"></div>

                                {[
                                    { step: 1, key: "step1" },
                                    { step: 2, key: "step2" },
                                    { step: 3, key: "step3" }
                                ].map((item, idx) => (
                                    <div key={idx} className="relative z-10 flex md:flex-col items-center md:items-center w-full md:w-1/3 gap-4 md:gap-4 pl-4 md:pl-0">
                                        {/* Number Badge */}
                                        <div className="flex-shrink-0 w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 text-white text-xl md:text-2xl font-bold flex items-center justify-center shadow-lg shadow-primary-500/30 border-4 border-neutral-50 dark:border-neutral-900 transform hover:scale-110 transition-transform duration-300">
                                            {item.step}
                                        </div>

                                        {/* Text Content */}
                                        <div className="text-left md:text-center flex-1">
                                            <h3 className="text-xl font-bold mb-2 text-neutral-900 dark:text-white">
                                                {t(`landing.howItWorks.${item.key}.title`)}
                                            </h3>
                                            <p className="text-neutral-600 dark:text-neutral-400 text-base leading-relaxed">
                                                {t(`landing.howItWorks.${item.key}.description`)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* AI Agents / MCP Section */}
                        <div className="mb-10 md:mb-12 relative overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-100 to-white dark:from-neutral-800 dark:to-neutral-900 shadow-2xl border border-neutral-200 dark:border-neutral-700 p-6 md:p-8 md:px-10 text-center max-w-4xl mx-auto">
                            <div className="absolute top-0 right-0 w-36 h-36 bg-primary-500/20 blur-3xl rounded-full -mr-10 -mt-10"></div>
                            <div className="absolute bottom-0 left-0 w-36 h-36 bg-info-500/20 blur-3xl rounded-full -ml-10 -mb-10"></div>

                            <div className="relative z-10 flex flex-col items-center justify-center">
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold tracking-wide uppercase bg-primary-100 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-700/60 mb-4">
                                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                    {t('landing.mcp.badge')}
                                </span>

                                <h3 className="text-2xl md:text-3xl font-bold mb-3 text-neutral-900 dark:text-white">
                                    {t('landing.mcp.title')}
                                </h3>
                                <p className="text-neutral-600 dark:text-neutral-300 max-w-xl mx-auto mb-6 text-base md:text-lg">
                                    {t('landing.mcp.description')}
                                </p>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full max-w-3xl mb-7 text-left">
                                    {['highlight1', 'highlight2', 'highlight3'].map((key) => (
                                        <div
                                            key={key}
                                            className="p-4 rounded-2xl bg-neutral-100/80 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700/80"
                                        >
                                            <div className="font-semibold text-sm text-neutral-900 dark:text-neutral-50 mb-1">
                                                {t(`landing.mcp.${key}.title`)}
                                            </div>
                                            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                                                {t(`landing.mcp.${key}.description`)}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                <Button
                                    variant="primary"
                                    onClick={() => navigate(user ? '/profile' : '/dashboard')}
                                    className="px-8 py-3 rounded-full font-bold shadow-lg shadow-primary-500/20 hover:shadow-xl hover:shadow-primary-500/30 transform hover:-translate-y-0.5 transition-all"
                                >
                                    <span>{t('landing.mcp.cta')}</span>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                    </svg>
                                </Button>
                            </div>
                        </div>

                        {/* Instagram/Social Section */}
                        <div className="mb-12 md:mb-16 relative overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-100 to-white dark:from-neutral-800 dark:to-neutral-900 shadow-2xl border border-neutral-200 dark:border-neutral-700 p-6 md:p-8 md:px-10 text-center max-w-4xl mx-auto">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/20 blur-3xl rounded-full -mr-10 -mt-10"></div>
                            <div className="absolute bottom-0 left-0 w-32 h-32 bg-purple-500/20 blur-3xl rounded-full -ml-10 -mb-10"></div>

                            <div className="relative z-10 flex flex-col items-center justify-center">
                                <div className="w-16 h-16 bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6 shadow-lg shadow-pink-500/30 transform -rotate-6">
                                    <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772 4.902 4.902 0 011.772-1.153c.636-.247 1.363-.416 2.427-.465 1.067-.047 1.409-.06 3.809-.06h.63zm1.44 1.883h-1.44c-2.527 0-2.82.01-3.816.059-1.01.049-1.558.217-1.92.358a3.07 3.07 0 00-1.129.735 3.07 3.07 0 00-.735 1.129c-.141.362-.309.91-.358 1.92-.049.996-.059 1.29-.059 3.816v1.44c0 2.527.01 2.82.059 3.816.049 1.01.217 1.558.358 1.92a3.07 3.07 0 00.735 1.129 3.07 3.07 0 001.129.735c.362.141.91.309 1.92.358.996.049 1.29.059 3.816.059h1.44c2.527 0 2.82-.01 3.816-.059 1.01-.049 1.558-.217 1.92-.358a3.07 3.07 0 001.129-.735 3.07 3.07 0 00.735-1.129c.141-.362.309-.91.358-1.92.049-.996.059-1.29.059-3.816v-1.44c0-2.527-.01-2.82-.059-3.816-.049-1.01-.217-1.558-.358-1.92a3.07 3.07 0 00-.735-1.129 3.07 3.07 0 00-1.129-.735c-.362-.141-.91-.309-1.92-.358-.996-.049-1.29-.059-3.816-.059zM12 5.25a6.75 6.75 0 110 13.5 6.75 6.75 0 010-13.5zm0 1.883a4.867 4.867 0 100 9.734 4.867 4.867 0 000-9.734zM18.75 6.3a1.05 1.05 0 110 2.1 1.05 1.05 0 010-2.1z" clipRule="evenodd" />
                                    </svg>
                                </div>

                                <h3 className="text-2xl font-bold mb-4 text-neutral-900 dark:text-white">
                                    {t('landing.instagram.title', 'Join our Community on Instagram')}
                                </h3>
                                <p className="text-neutral-600 dark:text-neutral-300 max-w-lg mx-auto mb-8 text-lg">
                                    {t('landing.instagram.description', 'See how others are using efli to organize their gifts. Tips, tricks, and inspiration await!')}
                                </p>

                                <a
                                    href="https://instagram.com/efli.sk"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-bold hover:shadow-xl hover:shadow-pink-500/20 transform hover:-translate-y-1 transition-all"
                                >
                                    <span>{t('landing.instagram.cta', 'Follow @efli.sk')}</span>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                                </a>
                            </div>
                        </div>

                        {/* Footer Link Area - Simplified */}
                        <div className="text-neutral-500 dark:text-neutral-500 border-t border-neutral-200 dark:border-neutral-800 pt-8 pb-6">
                            <p className="text-base md:text-lg mb-2 md:mb-4 text-neutral-600 dark:text-neutral-400">
                                {t('landing.footer.text')}{' '}
                                <button
                                    type="button"
                                    onClick={() => navigate('/dashboard')}
                                    className="text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-bold underline decoration-2 underline-offset-4 decoration-primary-300 hover:decoration-primary-600 transition-all"
                                >
                                    {t('landing.footer.signin')}
                                </button>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default LandingPage;
