import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../services/api';

/**
 * Google OAuth callback handler.
 * 
 * This page receives the authorization code from Google after the user
 * completes the OAuth consent flow, then exchanges it for a token.
 */
const GoogleCallback = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { checkAuth } = useAuth();
    const [error, setError] = useState(null);
    const [processing, setProcessing] = useState(true);

    useEffect(() => {
        const handleCallback = async () => {
            const code = searchParams.get('code');
            const errorParam = searchParams.get('error');

            if (errorParam) {
                setError(t('modals.auth.google_cancelled'));
                setProcessing(false);
                return;
            }

            if (!code) {
                setError(t('modals.auth.google_error'));
                setProcessing(false);
                return;
            }

            try {
                // Get the redirect URI (must match what was sent to Google)
                const redirectUri = `${window.location.origin}/auth/google/callback`;

                // Exchange code for token
                const data = await authAPI.googleLogin(code, redirectUri);

                // Store the token
                localStorage.setItem('authToken', data.key);

                // Refresh auth state
                await checkAuth();

                // Redirect to dashboard
                navigate('/dashboard', { replace: true });
            } catch (err) {
                console.error('Google login error:', err);
                setError(err.response?.data?.error || t('modals.auth.google_error'));
                setProcessing(false);
            }
        };

        handleCallback();
    }, [searchParams, navigate, checkAuth, t]);

    // Show loading or error state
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
                        <div className="text-red-500 text-5xl mb-4">✕</div>
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                            {t('modals.auth.google_failed')}
                        </h2>
                        <p className="text-gray-600 dark:text-neutral-300 mb-6">
                            {error}
                        </p>
                        <button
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
