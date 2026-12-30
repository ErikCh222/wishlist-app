import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../components/ui';

const NotFound = () => {
    const navigate = useNavigate();
    const { t } = useTranslation();

    useEffect(() => {
        document.title = `efli - ${t('not_found.title')}`;
    }, [t]);

    return (
        <div className="min-h-[75vh] flex items-center justify-center px-4">
            <div className="max-w-md w-full bg-neutral-100 dark:bg-neutral-800 rounded-2xl shadow-lg p-8 text-center">
                <div className="text-6xl font-extrabold text-primary-500 mb-4">404</div>
                <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50 mb-2">
                    {t('not_found.title')}
                </h1>
                <p className="text-neutral-600 dark:text-neutral-400 mb-6">
                    {t('not_found.description')}
                </p>
                <Button variant="primary" onClick={() => navigate('/')}>
                    {t('common.back_to_home')}
                </Button>
            </div>
        </div>
    );
};

export default NotFound;
