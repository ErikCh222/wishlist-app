import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { listsAPI } from '../services/api';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';
import { useAuth } from '../context/AuthContext';

const ShareListModal = ({ isOpen, onClose, list, onUpdate }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [visibility, setVisibility] = useState(list?.visibility || 'private');
    const [collaboratorInput, setCollaboratorInput] = useState('');
    const [roleInput, setRoleInput] = useState('viewer');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [collaborators, setCollaborators] = useState(list?.collaborators || []);

    const isOwner = list && user && list.created_by.id === user.id;

    useEffect(() => {
        if (list) {
            setVisibility(list.visibility);
            setCollaborators(list.collaborators || []);
        }
    }, [list]);

    const handleVisibilityChange = async (e) => {
        const newVisibility = e.target.value;
        setVisibility(newVisibility);
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updatedList = await listsAPI.updateList(list.id, { visibility: newVisibility });
            onUpdate(updatedList);
            setSuccess(t('modals.share_list.success_visibility'));
        } catch (err) {
            setError(t('modals.share_list.error_visibility'));
            setVisibility(list.visibility); // Revert on error
        } finally {
            setLoading(false);
        }
    };

    const handleAddCollaborator = async (e) => {
        e.preventDefault();
        if (!collaboratorInput.trim()) return;

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const newCollaborator = await listsAPI.addCollaborator(list.id, {
                user_identifier: collaboratorInput,
                role: roleInput
            });

            // Update local state
            const updatedCollaborators = [...collaborators, newCollaborator];
            setCollaborators(updatedCollaborators);
            setCollaboratorInput('');
            setSuccess(t('modals.share_list.success_collaborator_add'));

            // Notify parent
            onUpdate({ ...list, collaborators: updatedCollaborators });
        } catch (err) {
            const errorMsg = err.response?.data?.error;
            let finalError = t('modals.share_list.error_collaborator_add');

            if (errorMsg) {
                const lowerMsg = errorMsg.toLowerCase();
                if (lowerMsg.includes('user not found')) finalError = t('modals.share_list.errors.user_not_found');
                else if (lowerMsg.includes('cannot add yourself')) finalError = t('modals.share_list.errors.self_collaborator');
                else if (lowerMsg.includes('already a collaborator')) finalError = t('modals.share_list.errors.already_collaborator');
                else if (lowerMsg.includes('invalid role')) finalError = t('modals.share_list.errors.invalid_role');
                else finalError = errorMsg; // Fallback to backend message
            }

            setError(finalError);
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveCollaborator = async (userId) => {
        if (!confirm(t('modals.share_list.confirm_remove_collaborator'))) return;

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            await listsAPI.removeCollaborator(list.id, userId);

            // Update local state
            const updatedCollaborators = collaborators.filter(c => c.user.id !== userId);
            setCollaborators(updatedCollaborators);
            setSuccess(t('modals.share_list.success_collaborator_remove'));

            // Notify parent
            onUpdate({ ...list, collaborators: updatedCollaborators });
        } catch (err) {
            setError(t('modals.share_list.error_collaborator_remove'));
        } finally {
            setLoading(false);
        }
    };

    const handleRoleUpdate = async (collaborator, newRole) => {
        if (collaborator.role === newRole) return;

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updatedCollaborator = await listsAPI.addCollaborator(list.id, {
                user_identifier: collaborator.user.email,
                role: newRole
            });

            // Update local state
            const updatedCollaborators = collaborators.map(c =>
                c.id === collaborator.id ? updatedCollaborator : c
            );
            setCollaborators(updatedCollaborators);
            setSuccess(t('modals.share_list.success_collaborator_add')); // Reusing add success message

            // Notify parent
            onUpdate({ ...list, collaborators: updatedCollaborators });
        } catch (err) {
            const errorMsg = err.response?.data?.error;
            let finalError = t('modals.share_list.error_collaborator_add');

            if (errorMsg && errorMsg.toLowerCase().includes('already')) {
                // Should not happen as we handle update, but just in case
            }
            setError(finalError);
        } finally {
            setLoading(false);
        }
    };

    const copyLink = () => {
        const url = `${window.location.origin}/join/${list.share_token}`;
        navigator.clipboard.writeText(url);
        setSuccess(t('modals.share_list.success_link_copied'));
        setTimeout(() => setSuccess(''), 3000);
    };

    const handleToggleShareLink = async (enabled) => {
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const updatedList = await listsAPI.updateList(list.id, { share_link_enabled: enabled });
            onUpdate(updatedList);
            setSuccess(enabled ? t('modals.share_list.success_share_link_enabled') : t('modals.share_list.success_share_link_disabled'));
        } catch (err) {
            setError(t('modals.share_list.error_share_link'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('modals.share_list.title')}>
            <div className="space-y-4">
                {error && <Alert variant="error">{error}</Alert>}
                {success && <Alert variant="success">{success}</Alert>}

                {/* Visibility Section
                    <div>
                        <h4 className="text-lg font-semibold mb-2 text-neutral-800 dark:text-neutral-100">{t('modals.share_list.visibility_section')}</h4>
                        <select
                            value={visibility}
                            onChange={handleVisibilityChange}
                            className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                            disabled={loading}
                        >
                            <option value="private">{t('modals.common.private')}</option>
                            <option value="friends">{t('modals.common.friends')}</option>
                            <option value="public">{t('modals.common.public')}</option>
                        </select>
                    </div> */}

                <hr className="border-neutral-200 dark:border-neutral-400" />

                {/* Share via Link Section */}
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <h4 className="text-lg font-semibold text-neutral-800 dark:text-neutral-100">{t('modals.share_list.share_link_section')}</h4>
                            <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('modals.share_list.share_link_desc')}</p>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={list?.share_link_enabled || false}
                                onChange={(e) => handleToggleShareLink(e.target.checked)}
                                className="sr-only peer"
                                disabled={loading}
                            />
                            <div className="w-11 h-6 bg-neutral-200 dark:bg-neutral-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 dark:peer-focus:ring-primary-600 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-neutral-200 after:border-neutral-300 dark:after:border-neutral-600 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600 dark:peer-checked:bg-primary-500"></div>
                        </label>
                    </div>

                    {list?.share_link_enabled && list?.share_token && (
                        <div className="flex gap-2 mt-3 w-full">
                            <input
                                type="text"
                                readOnly
                                value={`${window.location.origin}/join/${list.share_token}`}
                                className="flex-1 min-w-0 px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 text-sm"
                            />
                            <Button variant="outline" onClick={copyLink} className="shrink-0">
                                {t('modals.share_list.copy')}
                            </Button>
                        </div>
                    )}
                </div>

                <hr className="border-neutral-200 dark:border-neutral-400" />

                {/* Collaborators Section */}
                <div>
                    <h4 className="text-lg font-semibold mb-2 text-neutral-800 dark:text-neutral-100">{t('modals.share_list.collaborators_section')}</h4>

                    {/* Add Collaborator Form */}
                    <form onSubmit={handleAddCollaborator} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-start">
                        <div className="flex-1">
                            <Input
                                placeholder={t('modals.share_list.add_placeholder')}
                                value={collaboratorInput}
                                onChange={(e) => setCollaboratorInput(e.target.value)}
                                containerClassName="mb-0"
                            />
                        </div>
                        <div className="flex gap-2">
                            <div className="flex-1 sm:w-32">
                                <select
                                    value={roleInput}
                                    onChange={(e) => setRoleInput(e.target.value)}
                                    className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 h-[42px]"
                                >
                                    <option value="viewer">{t('modals.common.viewer')}</option>
                                    <option value="editor">{t('modals.common.editor')}</option>
                                </select>
                            </div>
                            <Button type="submit" variant="primary" disabled={loading || !collaboratorInput.trim()} className="h-[42px] whitespace-nowrap">
                                {t('modals.share_list.add_button')}
                            </Button>
                        </div>
                    </form>
                </div>

                <hr className="border-neutral-200 dark:border-neutral-400" />
                {/* Collaborators List */}
                <div>
                    <h4 className="text-lg font-semibold mb-2 text-neutral-800 dark:text-neutral-100">{t('modals.share_list.collaborators_desc')}</h4>
                    <div className="space-y-2">

                        {collaborators.length === 0 ? (
                            <p className="text-neutral-500 dark:text-neutral-400 text-sm italic">{t('modals.share_list.no_collaborators')}</p>
                        ) : (
                            collaborators.map((collaborator) => (
                                <div key={collaborator.id} className="flex justify-between items-center bg-neutral-50 dark:bg-neutral-800 p-3 rounded-xl">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="w-8 h-8 shrink-0 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center text-primary-600 dark:text-primary-400 font-bold text-sm">
                                            {(collaborator.user.first_name ? collaborator.user.first_name[0] : (collaborator.user.email ? collaborator.user.email[0] : 'U')).toUpperCase()}
                                        </div>
                                        <div className="font-medium text-neutral-900 dark:text-neutral-50 truncate">
                                            {collaborator.user.first_name && collaborator.user.last_name
                                                ? `${collaborator.user.first_name} ${collaborator.user.last_name}`
                                                : collaborator.user.email}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 ml-2">
                                        {isOwner ? (
                                            <div className="relative inline-block">
                                                <select
                                                    value={collaborator.role}
                                                    onChange={(e) => handleRoleUpdate(collaborator, e.target.value)}
                                                    className="appearance-none pl-3 pr-8 py-1 bg-neutral-100 dark:bg-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-600 border border-neutral-200 dark:border-neutral-600 rounded-full text-xs font-medium text-neutral-700 dark:text-neutral-200 focus:outline-none focus:ring-2 focus:ring-primary-500/50 cursor-pointer transition-colors"
                                                    disabled={loading}
                                                >
                                                    <option value="viewer">{t('modals.common.viewer')}</option>
                                                    <option value="editor">{t('modals.common.editor')}</option>
                                                </select>
                                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-neutral-500 dark:text-neutral-400">
                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                    </svg>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-xs px-2 py-0.5 bg-neutral-100 dark:bg-neutral-800 rounded-full text-neutral-500 dark:text-neutral-400 capitalize border border-neutral-200 dark:border-neutral-700 w-fit">
                                                {t(`modals.common.${collaborator.role}`)}
                                            </div>
                                        )}

                                        {isOwner && (
                                            <button
                                                onClick={() => handleRemoveCollaborator(collaborator.user.id)}
                                                className="text-error-500 dark:text-error-400 hover:text-error-700 dark:hover:text-error-300 text-sm font-medium p-1 transition-colors rounded-full hover:bg-error-50 dark:hover:bg-error-900/20"
                                                disabled={loading}
                                                title={t('modals.share_list.remove')}
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </Modal>
    );
};

export default ShareListModal;
