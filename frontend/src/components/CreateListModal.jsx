import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listsAPI } from '../services/api';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';
import { getErrorMessage } from '../utils/errorUtils';

const CreateListModal = ({ isOpen, onClose, onListCreated }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        visibility: 'private',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleClose = () => {
        setError('');
        onClose();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.title.trim()) {
            setError(t('modals.create_list.errors.title_required'));
            return;
        }

        setLoading(true);
        try {
            const newList = await listsAPI.createList({
                ...formData,
                title: formData.title.trim(),
            });
            setFormData({ title: '', description: '', visibility: 'private' });
            onListCreated(newList);
            onClose();
        } catch (err) {
            setError(getErrorMessage(err.response?.data, t, 'modals.create_list.errors.create_failed'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={t('modals.create_list.title')}>
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <Input
                    label={t('modals.create_list.title_label')}
                    type="text"
                    id="create-list-title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder={t('modals.create_list.title_placeholder')}
                    required
                    autoFocus
                />

                <div className="mb-6">
                    <label
                        className="block text-neutral-700 dark:text-neutral-200 font-semibold mb-2"
                        htmlFor="create-list-description"
                    >
                        {t('modals.create_list.desc_label')}
                    </label>
                    <textarea
                        id="create-list-description"
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        className="w-full px-4 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100"
                        placeholder={t('modals.create_list.desc_placeholder')}
                        rows={3}
                    />
                </div>

                <div className="flex gap-3">
                    <Button
                        type="button"
                        onClick={handleClose}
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
