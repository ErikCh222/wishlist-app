import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import Drawer from './Drawer';
import { Button, Input, Alert } from './ui';

const AuthModal = ({ isOpen, onClose, initialMode = 'login' }) => {
    const { t } = useTranslation();
    const [mode, setMode] = useState(initialMode);
    const { login, register } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Login State
    const [loginData, setLoginData] = useState({ email: '', password: '' });

    // Signup State
    const [signupData, setSignupData] = useState({
        username: '',
        email: '',
        password: '',
        password2: '',
        first_name: '',
        last_name: '',
    });

    useEffect(() => {
        setMode(initialMode);
        setError('');
        setLoginData({ email: '', password: '' });
        setSignupData({
            username: '',
            email: '',
            password: '',
            password2: '',
            first_name: '',
            last_name: '',
        });
    }, [isOpen, initialMode]);

    const handleLoginChange = (e) => {
        setLoginData({ ...loginData, [e.target.name]: e.target.value });
    };

    const handleSignupChange = (e) => {
        setSignupData({ ...signupData, [e.target.name]: e.target.value });
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const result = await login(loginData.email, loginData.password);
            if (result.success) {
                onClose();
            } else {
                setError(result.error);
            }
        } catch (err) {
            setError(t('modals.auth.unexpected_error'));
        } finally {
            setLoading(false);
        }
    };

    const handleSignupSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (signupData.password !== signupData.password2) {
            setError(t('modals.auth.passwords_mismatch'));
            return;
        }

        setLoading(true);
        try {
            const result = await register(signupData);
            if (result.success) {
                onClose();
            } else {
                // If the error is an object (from backend validation), format it
                if (typeof result.error === 'object') {
                    const errorMessages = Object.entries(result.error)
                        .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : value}`)
                        .join('\n');
                    setError(errorMessages);
                } else {
                    setError(result.error || t('modals.auth.signup_failed'));
                }
            }
        } catch (err) {
            setError(t('modals.auth.unexpected_error'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Drawer isOpen={isOpen} onClose={onClose}>
            {/* Toggle Header */}
            <div className="flex border-b border-gray-200 dark:border-neutral-400 mb-6">
                <button
                    className={`flex-1 pb-3 text-lg font-semibold transition-colors ${mode === 'login'
                        ? 'border-b-2 border-primary-600 text-primary-600'
                        : 'text-gray-500 dark:text-neutral-200 hover:text-gray-700 dark:hover:text-neutral-200'
                        }`}
                    onClick={() => {
                        setMode('login');
                        setError('');
                    }}
                >
                    {t('modals.auth.login_tab')}
                </button>
                <button
                    className={`flex-1 pb-3 text-lg font-semibold transition-colors ${mode === 'signup'
                        ? 'border-b-2 border-primary-600 text-primary-600'
                        : 'text-gray-500 dark:text-neutral-200 hover:text-gray-700 dark:hover:text-neutral-200'
                        }`}
                    onClick={() => {
                        setMode('signup');
                        setError('');
                    }}
                >
                    {t('modals.auth.signup_tab')}
                </button>
            </div>

            {error && <Alert variant="error" className="mb-4 whitespace-pre-line">{error}</Alert>}

            {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <Input
                        label={t('modals.auth.email_label')}
                        type="text"
                        name="email"
                        value={loginData.email}
                        onChange={handleLoginChange}
                        placeholder={t('modals.auth.email_placeholder')}
                        required
                        autoFocus
                    />
                    <Input
                        label={t('modals.auth.password_label')}
                        type="password"
                        name="password"
                        value={loginData.password}
                        onChange={handleLoginChange}
                        placeholder={t('modals.auth.password_placeholder')}
                        required
                    />
                    <div className="pt-2">
                        <Button type="submit" variant="primary" disabled={loading} className="w-full">
                            {loading ? t('modals.auth.logging_in') : t('modals.auth.login_button')}
                        </Button>
                    </div>
                </form>
            ) : (
                <form onSubmit={handleSignupSubmit} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <Input
                            label={t('modals.auth.first_name_label')}
                            type="text"
                            name="first_name"
                            value={signupData.first_name}
                            onChange={handleSignupChange}
                            placeholder={t('modals.auth.first_name_placeholder')}
                            required
                        />
                        <Input
                            label={t('modals.auth.last_name_label')}
                            type="text"
                            name="last_name"
                            value={signupData.last_name}
                            onChange={handleSignupChange}
                            placeholder={t('modals.auth.last_name_placeholder')}
                            required
                        />
                    </div>
                    <Input
                        label={t('modals.auth.username_label')}
                        type="text"
                        name="username"
                        value={signupData.username}
                        onChange={handleSignupChange}
                        placeholder={t('modals.auth.username_placeholder')}
                        required
                    />
                    <Input
                        label={t('modals.auth.email_label')}
                        type="email"
                        name="email"
                        value={signupData.email}
                        onChange={handleSignupChange}
                        placeholder={t('modals.auth.email_placeholder')}
                        required
                    />
                    <Input
                        label={t('modals.auth.password_label')}
                        type="password"
                        name="password"
                        value={signupData.password}
                        onChange={handleSignupChange}
                        placeholder={t('modals.auth.create_password_placeholder')}
                        required
                    />
                    <Input
                        label={t('modals.auth.confirm_password_label')}
                        type="password"
                        name="password2"
                        value={signupData.password2}
                        onChange={handleSignupChange}
                        placeholder={t('modals.auth.confirm_password_placeholder')}
                        required
                    />
                    <div className="pt-2">
                        <Button type="submit" variant="primary" disabled={loading} className="w-full">
                            {loading ? t('modals.auth.signing_up') : t('modals.auth.signup_button')}
                        </Button>
                    </div>
                </form>
            )}
        </Drawer>
    );
};

export default AuthModal;
