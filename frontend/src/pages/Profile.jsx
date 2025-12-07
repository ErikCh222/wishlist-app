import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { usersAPI, listsAPI, itemsAPI } from '../services/api';
import { Button, Input, Alert } from '../components/ui';
import ProfileDropdown from '../components/ProfileDropdown';
import Modal from '../components/Modal';
import { getErrorMessage } from '../utils/errorUtils';

const Profile = () => {
    const { user, setUser, logout, checkAuth } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    // Profile form state
    const [formData, setFormData] = useState({
        email: '',
        first_name: '',
        last_name: '',
        date_of_birth: '',
        profile_visibility: 'public'
    });

    // Password change state
    const [passwordData, setPasswordData] = useState({
        old_password: '',
        new_password: '',
        confirm_password: ''
    });

    // Delete account state
    const [deletePassword, setDeletePassword] = useState('');

    // UI state - separate for each section
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState('');
    const [profileSuccess, setProfileSuccess] = useState('');

    const [passwordLoading, setPasswordLoading] = useState(false);
    const [passwordError, setPasswordError] = useState('');
    const [passwordSuccess, setPasswordSuccess] = useState('');

    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const [stats, setStats] = useState({ listsCreated: 0, itemsTaken: 0, collaborations: 0 });

    // Confirmation modal
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [showDangerZone, setShowDangerZone] = useState(false);

    useEffect(() => {
        document.title = 'efli - profile';
    }, []);

    useEffect(() => {
        if (user) {
            setFormData({
                email: user.email || '',
                first_name: user.first_name || '',
                last_name: user.last_name || '',
                date_of_birth: user.date_of_birth || '',
                profile_visibility: user.profile_visibility || 'public'
            });
            fetchStats();
        }
    }, [user]);

    const fetchStats = async () => {
        try {
            const lists = await listsAPI.getLists();
            const items = await itemsAPI.getItems();

            const myLists = lists.filter(l => l.created_by?.id === user.id);
            const takenItems = items.filter(i => i.taken_by?.id === user.id);
            const collaborations = lists.filter(l =>
                l.created_by?.id !== user.id &&
                l.collaborators?.some(c => c.user?.id === user.id)
            );

            setStats({
                listsCreated: myLists.length,
                itemsTaken: takenItems.length,
                collaborations: collaborations.length
            });
        } catch (err) {
            console.error('Failed to fetch stats:', err);
        }
    };

    const handleProfileUpdate = async (e) => {
        e.preventDefault();
        setProfileLoading(true);
        setProfileError('');
        setProfileSuccess('');

        // Prepare payload with only changed fields
        const payload = {};
        if (formData.first_name !== user.first_name) payload.first_name = formData.first_name;
        if (formData.last_name !== user.last_name) payload.last_name = formData.last_name;
        if (formData.profile_visibility !== user.profile_visibility) payload.profile_visibility = formData.profile_visibility;

        // Handle date of birth - only if changed
        const currentDate = user.date_of_birth || '';
        const newDate = formData.date_of_birth || '';
        if (newDate !== currentDate) {
            payload.date_of_birth = newDate || null; // Send null if empty string
        }

        if (Object.keys(payload).length === 0) {
            setProfileLoading(false);
            return;
        }

        try {
            const updatedUser = await usersAPI.updateProfile(payload);
            await checkAuth(); // Refresh user data
            setProfileSuccess(t('profile.save_success'));
            setTimeout(() => setProfileSuccess(''), 5000);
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

        // Validate all fields before API call
        if (!passwordData.old_password) {
            setPasswordError(t('modals.auth.errors.password_required'));
            return;
        }

        if (!passwordData.new_password) {
            setPasswordError(t('modals.auth.errors.password_required'));
            return;
        }

        if (!passwordData.confirm_password) {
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
            await usersAPI.changePassword(passwordData.old_password, passwordData.new_password);
            setPasswordSuccess('Password changed successfully!');
            setPasswordData({ old_password: '', new_password: '', confirm_password: '' });
            setTimeout(() => setPasswordSuccess(''), 5000);
        } catch (err) {
            setPasswordError(getErrorMessage(err.response?.data, t));
        } finally {
            setPasswordLoading(false);
        }
    };

    const handleDeleteAccount = async () => {
        setDeleteLoading(true);
        setDeleteError('');

        try {
            await usersAPI.deleteAccount(deletePassword);
            await logout();
            navigate('/');
        } catch (err) {
            setDeleteError(getErrorMessage(err.response?.data, t));
            setShowDeleteModal(false);
            setDeleteLoading(false);
        }
    };

    if (!user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
                <div className="text-center">
                    <p className="text-neutral-600 dark:text-neutral-400">Please log in to view your profile</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
            {/* Header */}
            <div className="bg-neutral-100 dark:bg-neutral-800 shadow-md">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/')} className="cursor-pointer hover:opacity-80 transition">
                            <img
                                src="/efli_small_logo.png"
                                alt="EFLI"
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
                {/* User Statistics */}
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
                            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                {t('profile.email')}
                            </label>
                            <input
                                type="email"
                                value={formData.email}
                                disabled
                                className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 cursor-not-allowed"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    {t('profile.first_name')}
                                </label>
                                <Input
                                    type="text"
                                    value={formData.first_name}
                                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                    {t('profile.last_name')}
                                </label>
                                <Input
                                    type="text"
                                    value={formData.last_name}
                                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                {t('profile.date_of_birth')}
                            </label>
                            <Input
                                type="date"
                                value={formData.date_of_birth}
                                onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                            />
                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                                {t('profile.date_of_birth_hint')}
                            </p>
                        </div>
                        {/* 
                        <div>
                            <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                                {t('profile.visibility')}
                            </label>
                            <select
                                value={formData.profile_visibility}
                                onChange={(e) => setFormData({ ...formData, profile_visibility: e.target.value })}
                                className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 bg-neutral-200 dark:bg-neutral-800"
                            >
                                <option value="public">{t('modals.common.public')}</option>
                                <option value="friends">{t('modals.common.friends')}</option>
                                <option value="private">{t('modals.common.private')}</option>
                            </select>
                        </div> */}

                        <div className="text-sm text-neutral-500 dark:text-neutral-400">
                            {t('profile.member_since')} {new Date(user.created_at).toLocaleDateString()}
                        </div>

                        <Button type="submit" variant="primary" disabled={profileLoading}>
                            {profileLoading ? t('profile.saving') : t('profile.save_changes')}
                        </Button>
                    </form>
                </div>

                {/* Change Password */}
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

                {/* Delete Account - Danger Zone */}
                <div className="bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-800 rounded-xl overflow-hidden">
                    <button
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
                            <p className="text-sm text-error-700 dark:text-error-400 mb-4">
                                {t('profile.delete_account_warning')}
                            </p>
                            <Button
                                variant="danger"
                                onClick={() => setShowDeleteModal(true)}
                            >
                                {t('profile.delete_account')}
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Delete Account Confirmation Modal */}

            <Modal isOpen={showDeleteModal} onClose={() => setShowDeleteModal(false)} title={t('profile.delete_account')}>
                <div className="space-y-4">
                    <p className="text-neutral-700 dark:text-neutral-300">
                        {t('profile.delete_account_confirm_msg')}
                    </p>
                    <Input
                        type="password"
                        placeholder="Enter your password to confirm"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                    />
                    <div className="flex justify-end gap-3">
                        <Button variant="secondary" onClick={() => setShowDeleteModal(false)} disabled={deleteLoading}>
                            {t('modals.common.cancel')}
                        </Button>
                        <Button variant="danger" onClick={handleDeleteAccount} disabled={deleteLoading}>
                            {t('profile.delete_account')}
                        </Button>
                    </div>
                </div>

            </Modal>
        </div>
    );
};

export default Profile;
