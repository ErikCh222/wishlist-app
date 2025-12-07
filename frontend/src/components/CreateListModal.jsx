import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listsAPI } from '../services/api';
import Modal from '../components/Modal';
import { Button, Input, Alert } from './ui';
import { useAuth } from '../context/AuthContext';

const CreateListModal = ({ isOpen, onClose, onListCreated }) => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        visibility: 'private',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const canCreatePublic = user?.profile_visibility === 'public';

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.title.trim()) {
            setError('Title is required');
            return;
        }

        setLoading(true);
        try {
            const newList = await listsAPI.createList(formData);
            setFormData({ title: '', description: '', visibility: 'private' });
            onListCreated(newList);
            onClose();
        } catch (err) {
            setError(err.response?.data?.detail || 'Failed to create list');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={t('modals.create_list.title')}>
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <Input
                    label={t('modals.create_list.title_label')}
                    type="text"
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder={t('modals.create_list.title_placeholder')}
                    required
                />

                <div className="mb-4">
                    <label className="block text-neutral-700 dark:text-neutral-200 font-semibold mb-2" htmlFor="description">
                        {t('modals.create_list.desc_label')}
                    </label>
                    <textarea
                        id="description"
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-200 dark:bg-neutral-700 text-neutral-900 dark:text-neutral-100"
                        placeholder={t('modals.create_list.desc_placeholder')}
                        rows="3"
                    />
                </div>

                {/* <div className="mb-6">
                    <label className="block text-neutral-700 dark:text-neutral-200 font-semibold mb-2" htmlFor="visibility">
                        {t('modals.create_list.visibility_label')}
                    </label>
                    <select
                        id="visibility"
                        name="visibility"
                        value={formData.visibility}
                        onChange={handleChange}
                        className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-200 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                    >
                        <option value="private">{t('modals.common.private')}</option>
                        <option value="friends">{t('modals.common.friends')}</option>
                        <option value="public" disabled={!canCreatePublic}>
                            {t('modals.common.public')} {!canCreatePublic && '(Requires Public Profile)'}
                        </option>
                    </select>
                    {!canCreatePublic && (
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                            * To create public lists, your profile visibility must be set to Public.
                        </p>
                    )}
                </div> */}

                <div className="flex gap-3">
                    <Button
                        type="button"
                        onClick={onClose}
                        variant="outline"
                        disabled={loading}
                        className="flex-1"
                    >
                        {t('modals.common.cancel')}
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={loading}
                        className="flex-1"
                    >
                        {loading ? t('modals.create_list.submitting') : t('modals.create_list.submit')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateListModal;
