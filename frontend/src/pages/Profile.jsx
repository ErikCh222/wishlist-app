import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../services/api';
import { Button, Input, Alert } from '../components/ui';
import ProfileDropdown from '../components/ProfileDropdown';
import Modal from '../components/Modal';
import McpAccessSection from '../components/McpAccessSection';
import { getErrorMessage } from '../utils/errorUtils';
import { setAuthToken } from '../utils/storage';

const Profile = () => {
    const { user, clearSession, checkAuth } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const [formData, setFormData] = useState({
        email: '',
        first_name: '',
        last_name: '',
        date_of_birth: '',
        profile_visibility: 'public',
    });

    const [passwordData, setPasswordData] = useState({
        old_password: '',
        new_password: '',
        confirm_password: '',
    });

    const [deletePassword, setDeletePassword] = useState('');

    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState('');
    const [profileSuccess, setProfileSuccess] = useState('');

    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');

    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [stats, setStats] = useState({ listsCreated: 0, itemsTaken: 0, collaborations: 0 });

    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showDangerZone, setShowDangerZone] = useState(false);

    const profileTimerRef = useRef(null);
    const passwordTimerRef = useRef(null);

    const hasUsablePassword = user?.has_usable_password !== false;

    useEffect(() => {
        document.title = `efli - ${t('profile.title')}`;
    }, [t]);

    useEffect(() => {
        return () => {
            if (profileTimerRef.current) window.clearTimeout(profileTimerRef.current);
            if (passwordTimerRef.current) window.clearTimeout(passwordTimerRef.current);
        };
    }, []);

    useEffect(() => {
        if (!user) return;
        setFormData({
            email: user.email || '',
            first_name: user.first_name || '',
            last_name: user.last_name || '',
            date_of_birth: user.date_of_birth || '',
            profile_visibility: user.profile_visibility || 'public',
        });
    }, [user]);

    useEffect(() => {
        if (!user?.id) {
            return undefined;
        }
        const controller = new AbortController();

        usersAPI
            .getStats({ signal: controller.signal })
            .then((data) => {
                if (controller.signal.aborted) return;
                setStats({
                    listsCreated: data?.lists_created ?? 0,
                    itemsTaken: data?.items_reserved ?? 0,
                    collaborations: data?.collaborations ?? 0,
                });
            })
            .catch(() => {
                // Non-critical stats failure; leave defaults intact.
            });

        return () => {
            controller.abort();
        };
    }, [user?.id]);

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        setProfileLoading(true);
        setProfileError('');
        setProfileSuccess('');

        const payload = {};
        if (formData.first_name !== user.first_name) payload.first_name = formData.first_name;
        if (formData.last_name !== user.last_name) payload.last_name = formData.last_name;
        if (formData.profile_visibility !== user.profile_visibility) {
            payload.profile_visibility = formData.profile_visibility;
        }

        const currentDate = user.date_of_birth || '';
        const newDate = formData.date_of_birth || '';
        if (newDate !== currentDate) {
            payload.date_of_birth = newDate || null;
        }

        if (Object.keys(payload).length === 0) {
            setProfileLoading(false);
            return;
        }

        try {
            await usersAPI.updateProfile(payload);
            await checkAuth();
            setProfileSuccess(t('profile.save_success'));
            if (profileTimerRef.current) window.clearTimeout(profileTimerRef.current);
            profileTimerRef.current = window.setTimeout(() => setProfileSuccess(''), 5000);
        } catch (err) {
            setProfileError(getErrorMessage(err.response?.data, t));
        } finally {
            setProfileLoading(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        setPasswordError('');
        setPasswordSuccess('');

        if (!passwordData.old_password || !passwordData.new_password || !passwordData.confirm_password) {
            setPasswordError(t('modals.auth.errors.password_required'));
            return;
        }

        if (passwordData.new_password !== passwordData.confirm_password) {
            setPasswordError(t('modals.auth.passwords_mismatch'));
            return;
        }

        if (passwordData.new_password.length < 8) {
            setPasswordError(t('modals.auth.errors.password_too_short'));
            return;
        }

        setPasswordLoading(true);
        try {
            const response = await usersAPI.changePassword(
                passwordData.old_password,
                passwordData.new_password,
            );
            // Save rotated DRF token returned by the backend after password change.
            if (response?.key) {
                setAuthToken(response.key);
            }
            setPasswordSuccess(response?.detail || response?.message || t('profile.save_success'));
            setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
            if (passwordTimerRef.current) window.clearTimeout(passwordTimerRef.current);
            passwordTimerRef.current = window.setTimeout(() => setPasswordSuccess(''), 5000);
        } catch (err) {
            setPasswordError(getErrorMessage(err.response?.data, t));
        } finally {
            setPasswordLoading(false);
        }
    };

    const openDeleteModal = () => {
        setDeleteError('');
        setDeletePassword('');
        setShowDeleteModal(true);
    };

    const closeDeleteModal = () => {
        if (deleteLoading) return;
        setShowDeleteModal(false);
        setDeletePassword('');
        setDeleteError('');
    };

    const handleDeleteAccount = async () => {
        if (hasUsablePassword && !deletePassword) {
            setDeleteError(t('modals.auth.errors.password_required'));
            return;
        }

        setDeleteLoading(true);
        setDeleteError('');

        try {
            const confirmation = hasUsablePassword
                ? { password: deletePassword }
                : { confirm: true };
            await usersAPI.deleteAccount(confirmation);
            // The backend already revoked all tokens; clear local session state directly
            // instead of firing a post-delete POST /auth/logout/.
            clearSession();
            navigate('/', { replace: true });
        } catch (err) {
            setDeleteError(getErrorMessage(err.response?.data, t));
            setDeleteLoading(false);
        }
    };

    if (!user) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
            <div className="bg-neutral-100 dark:bg-neutral-800 shadow-md">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={() => navigate('/')} className="cursor-pointer hover:opacity-80 transition">
                            <img
                                src="/efli_small_logo.png"
                                alt="efli"
                                className="h-8 w-8 object-contain"
                            />
                        </button>
                        <Button variant="ghost" onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            {t('list_detail.back_to_dashboard')}
                        </Button>
                    </div>
                    <ProfileDropdown />
                </div>
            </div>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 text-center">
                        <div className="text-3xl font-bold text-primary-600 dark:text-primary-400 mb-2">{stats.listsCreated}</div>
                        <div className="text-neutral-600 dark:text-neutral-400">{t('profile.stats.created')}</div>
                    </div>
                    <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 text-center">
                        <div className="text-3xl font-bold text-success-600 dark:text-success-400 mb-2">{stats.itemsTaken}</div>
                        <div className="text-neutral-600 dark:text-neutral-400">{t('profile.stats.taken')}</div>
                    </div>
                    <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 text-center">
                        <div className="text-3xl font-bold text-purple-600 dark:text-purple-400 mb-2">{stats.collaborations}</div>
                        <div className="text-neutral-600 dark:text-neutral-400">{t('profile.stats.collaborations')}</div>
                    </div>
                </div>

                <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 mb-6">
                    <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50 mb-4">{t('profile.personal_info')}</h2>
                    {profileError && <Alert variant="error" className="mb-4">{profileError}</Alert>}
                    {profileSuccess && <Alert variant="success" className="mb-4">{profileSuccess}</Alert>}
                    <form onSubmit={handleProfileUpdate} className="space-y-4">
                        <div>
                            <label htmlFor="profile-email" className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                {t('profile.email')}
                            </label>
                            <input
                                id="profile-email"
                                type="email"
                                value={formData.email}
                                disabled
                                className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 cursor-not-allowed"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input
                                label={t('profile.first_name')}
                                type="text"
                                value={formData.first_name}
                                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                                containerClassName="mb-0"
                            />
                            <Input
                                label={t('profile.last_name')}
                                type="text"
                                value={formData.last_name}
                                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                                containerClassName="mb-0"
                            />
                        </div>

                        <div>
                            <Input
                                label={t('profile.date_of_birth')}
                                type="date"
                                value={formData.date_of_birth}
                                onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                                containerClassName="mb-0"
                            />
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                                {t('profile.date_of_birth_hint')}
                            </p>
                        </div>

                        <div className="text-sm text-neutral-500 dark:text-neutral-400">
                            {t('profile.member_since')} {new Date(user.created_at).toLocaleDateString()}
                        </div>

                        <Button type="submit" variant="primary" disabled={profileLoading}>
                            {profileLoading ? t('profile.saving') : t('profile.save_changes')}
                        </Button>
                    </form>
                </div>

                {hasUsablePassword && (
                    <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 mb-6">
                        <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50 mb-4">{t('profile.change_password')}</h2>
                        {passwordError && <Alert variant="error" className="mb-4">{passwordError}</Alert>}
                        {passwordSuccess && <Alert variant="success" className="mb-4">{passwordSuccess}</Alert>}
                        <form onSubmit={handlePasswordChange} className="space-y-4">
                            <Input
                                type="password"
                                placeholder={t('profile.current_password')}
                                value={passwordData.old_password}
                                onChange={(e) => setPasswordData({ ...passwordData, old_password: e.target.value })}
                                required
                            />
                            <Input
                                type="password"
                                placeholder={t('profile.new_password')}
                                value={passwordData.new_password}
                                onChange={(e) => setPasswordData({ ...passwordData, new_password: e.target.value })}
                                required
                            />
                            <Input
                                type="password"
                                placeholder={t('profile.confirm_password')}
                                value={passwordData.confirm_password}
                                onChange={(e) => setPasswordData({ ...passwordData, confirm_password: e.target.value })}
                                required
                            />
                            <Button type="submit" variant="primary" disabled={passwordLoading}>
                                {passwordLoading ? t('profile.saving') : t('profile.change_password')}
                            </Button>
                        </form>
                    </div>
                )}

                <McpAccessSection />

                <div className="bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-800 rounded-xl overflow-hidden">
                    <button
                        type="button"
                        onClick={() => setShowDangerZone(!showDangerZone)}
                        className="w-full px-6 py-4 flex items-center justify-between hover:bg-error-100 dark:hover:bg-error-900/30 transition"
                    >
                        <div className="flex items-center gap-2">
                            <svg className="w-5 h-5 text-error-600 dark:text-error-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <h2 className="text-xl font-semibold text-error-700 dark:text-error-400">{t('profile.danger_zone')}</h2>
                        </div>
                        <svg
                            className={`w-5 h-5 text-error-600 dark:text-error-400 transition-transform ${showDangerZone ? 'rotate-180' : ''}`}
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                    </button>
                    {showDangerZone && (
                        <div className="px-6 pb-6 pt-2 border-t border-error-200 dark:border-error-800">
                            {deleteError && !showDeleteModal && (
                                <Alert variant="error" className="mb-4">{deleteError}</Alert>
                            )}
                            <p className="text-sm text-error-700 dark:text-error-400 mb-4">
                                {t('profile.delete_account_warning')}
                            </p>
                            <Button
                                variant="danger"
                                onClick={openDeleteModal}
                            >
                                {t('profile.delete_account')}
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            <Modal isOpen={showDeleteModal} onClose={closeDeleteModal} title={t('profile.delete_account')}>
                <div className="space-y-4">
                    {deleteError && <Alert variant="error">{deleteError}</Alert>}
                    <p className="text-neutral-700 dark:text-neutral-300">
                        {t('profile.delete_account_confirm_msg')}
                    </p>
                    {hasUsablePassword && (
                        <Input
                            type="password"
                            placeholder={t('modals.auth.password_placeholder')}
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            containerClassName="mb-0"
                        />
                    )}
                    <div className="flex justify-end gap-3">
                        <Button variant="secondary" onClick={closeDeleteModal} disabled={deleteLoading}>
                            {t('modals.common.cancel')}
                        </Button>
                        <Button
                            variant="danger"
                            onClick={handleDeleteAccount}
                            disabled={deleteLoading || (hasUsablePassword && !deletePassword)}
                        >
                            {t('profile.delete_account')}
                        </Button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default Profile;
