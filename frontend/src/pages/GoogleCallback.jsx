import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';
import { consumeGoogleOAuthState, getGoogleRedirectUri } from '../utils/oauth';
import { setAuthToken } from '../utils/storage';

/**
 * Google OAuth 2.0 callback handler.
 *
 * Verifies the anti-CSRF `state` parameter, forwards the stored PKCE
 * `code_verifier`, and guards against duplicate exchanges under React
 * StrictMode or parent re-renders via a single-flight ref.
 */
const GoogleCallback = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { checkAuth } = useAuth();
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(true);
    const hasProcessedRef = useRef(false);

    useEffect(() => {
        if (hasProcessedRef.current) {
            return;
        }
        hasProcessedRef.current = true;

        const handleCallback = async () => {
            const code = searchParams.get('code');
            const returnedState = searchParams.get('state');
            const errorParam = searchParams.get('error');

            // Always consume stored OAuth state immediately so it cannot be replayed.
            const oauthTransaction = consumeGoogleOAuthState(returnedState);

            if (errorParam) {
                setError(t('modals.auth.google_cancelled'));
                setProcessing(false);
                return;
            }

            if (!code || !oauthTransaction) {
                setError(t('modals.auth.google_error'));
                setProcessing(false);
                return;
            }

            try {
                const data = await authAPI.googleLogin(
                    code,
                    getGoogleRedirectUri(),
                    oauthTransaction.codeVerifier,
                );

                if (!setAuthToken(data?.key || data?.token)) {
                    setError(t('modals.auth.google_error'));
                    setProcessing(false);
                    return;
                }

                await checkAuth();
                navigate(oauthTransaction.returnTo || '/dashboard', { replace: true });
            } catch (err) {
                const backendError = err.response?.data?.detail || err.response?.data?.error;
                setError(typeof backendError === 'string' ? backendError : t('modals.auth.google_error'));
                setProcessing(false);
            }
        };

        handleCallback();
    }, [searchParams, navigate, checkAuth, t]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-neutral-900">
            <div className="max-w-md w-full p-8 bg-white dark:bg-neutral-800 rounded-xl shadow-lg text-center">
                {processing ? (
                    <>
                        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent mx-auto mb-4"></div>
                        <p className="text-gray-600 dark:text-neutral-300">
                            {t('modals.auth.google_processing')}
                        </p>
                    </>
                ) : error ? (
                    <>
                        <div className="text-red-500 text-5xl mb-4" aria-hidden="true">✕</div>
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                            {t('modals.auth.google_failed')}
                        </h2>
                        <p className="text-gray-600 dark:text-neutral-300 mb-6">
                            {error}
                        </p>
                        <button
                            type="button"
                            onClick={() => navigate('/')}
                            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                        >
                            {t('common.back_to_home')}
                        </button>
                    </>
                ) : null}
            </div>
        </div>
    );
};

export default GoogleCallback;
