import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export default function Footer() {
    const { t } = useTranslation();
    const currentYear = new Date().getFullYear();

    return (
        <footer className="bg-neutral-100 dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-800 py-8 mt-auto">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0 text-sm text-neutral-600 dark:text-neutral-400">

                    {/* Copyright */}
                    <div className="flex items-center space-x-2">
                        <span>&copy; {currentYear} efli.sk</span>
                    </div>

                    {/* Links */}
                    <div className="flex flex-wrap justify-center gap-6">
                        <a
                            href="mailto:kontakt@efli.sk"
                            className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                        >
                            {t('footer.contact')}
                        </a>

                        <a
                            href="https://instagram.com/efli.sk"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                        >
                            Instagram
                        </a>

                        <Link
                            to="/privacy"
                            className="hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                        >
                            {t('footer.privacy_policy')}
                        </Link>
                    </div>

                </div>
            </div>
        </footer>
    );
}
