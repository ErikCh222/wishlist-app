import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { listsAPI } from '../services/api';
import { Button, Alert } from '../components/ui';
import { getErrorMessage } from '../utils/errorUtils';
import { setListShareToken } from '../utils/storage';

const JoinList = () => {
    const { token } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(() => Boolean(token));

    useEffect(() => {
        document.title = 'efli - join list';
    }, []);

    useEffect(() => {
        if (!token) {
            return undefined;
        }

        const controller = new AbortController();

        listsAPI
            .joinViaLink(token, { signal: controller.signal })
            .then((response) => {
                if (controller.signal.aborted) return;
                setListShareToken(response.id, token);
                navigate(`/list/${response.id}`, {
                    replace: true,
                    state: { shareToken: token, joined: true },
                });
            })
            .catch((err) => {
                if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return;
                setError(getErrorMessage(err.response?.data, t, 'join_list.invalid_link'));
                setLoading(false);
            });

        return () => {
            controller.abort();
        };
    }, [token, navigate, t]);

    const displayError = !token ? t('join_list.invalid_link') : error;

    if (token && loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-500 mx-auto mb-4"></div>
                    <div className="text-xl text-neutral-600 dark:text-neutral-300">{t('join_list.joining')}</div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
            <div className="max-w-md w-full mx-auto p-6">
                <Alert variant="error">{displayError}</Alert>
                <div className="text-center mt-4">
                    <Button
                        variant="primary"
                        onClick={() => navigate('/dashboard')}
                    >
                        {t('join_list.go_dashboard')}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default JoinList;
