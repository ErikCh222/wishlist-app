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
                            className="flex items-center gap-2 hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772 4.902 4.902 0 011.772-1.153c.636-.247 1.363-.416 2.427-.465 1.067-.047 1.409-.06 3.809-.06h.63zm1.44 1.883h-1.44c-2.527 0-2.82.01-3.816.059-1.01.049-1.558.217-1.92.358a3.07 3.07 0 00-1.129.735 3.07 3.07 0 00-.735 1.129c-.141.362-.309.91-.358 1.92-.049.996-.059 1.29-.059 3.816v1.44c0 2.527.01 2.82.059 3.816.049 1.01.217 1.558.358 1.92a3.07 3.07 0 00.735 1.129 3.07 3.07 0 001.129.735c.362.141.91.309 1.92.358.996.049 1.29.059 3.816.059h1.44c2.527 0 2.82-.01 3.816-.059 1.01-.049 1.558-.217 1.92-.358a3.07 3.07 0 001.129-.735 3.07 3.07 0 00.735-1.129c.141-.362.309-.91.358-1.92.049-.996.059-1.29.059-3.816v-1.44c0-2.527-.01-2.82-.059-3.816-.049-1.01-.217-1.558-.358-1.92a3.07 3.07 0 00-.735-1.129 3.07 3.07 0 00-1.129-.735c-.362-.141-.91-.309-1.92-.358-.996-.049-1.29-.059-3.816-.059zM12 5.25a6.75 6.75 0 110 13.5 6.75 6.75 0 010-13.5zm0 1.883a4.867 4.867 0 100 9.734 4.867 4.867 0 000-9.734zM18.75 6.3a1.05 1.05 0 110 2.1 1.05 1.05 0 010-2.1z" clipRule="evenodd" />
                            </svg>
                            <span>Instagram</span>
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
