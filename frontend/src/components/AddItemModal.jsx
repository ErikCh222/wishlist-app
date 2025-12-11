import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import EmojiPicker from './EmojiPicker';
import { Button, Input, Alert } from './ui';

const AddItemModal = ({ isOpen, onClose, onItemAdded, listId, listsAPI, ...props }) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        content: '',
        link: '',
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleEmojiSelect = (emoji) => {
        setFormData(prev => ({
            ...prev,
            content: prev.content + emoji
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.content.trim()) {
            setError(t('modals.add_item.errors.content_required'));
            return;
        }

        const tempId = `temp-${Date.now()}`;
        const tempItem = {
            id: tempId,
            content: formData.content,
            link: formData.link || null,
            is_completed: false,
            taken_by: null,
            created_at: new Date().toISOString()
        };

        // Optimistic update
        onItemAdded(tempItem);

        // Close modal immediately
        handleClose();

        try {
            // Perform actual API call
            const newItem = await listsAPI.addItem(listId, {
                content: formData.content,
                link: formData.link || null
            });

            // Replace temp item with real item
            if (props.onItemReplace) {
                props.onItemReplace(tempId, newItem);
            }
        } catch (err) {
            console.error('Add item error:', err);
            // Remove the optimistic item
            if (props.onItemRemoveLocal) {
                props.onItemRemoveLocal(tempId);
            }
            // Notify parent of error since modal is closed
            if (props.onError) {
                props.onError(err.response?.data?.detail || t('list_detail.errors.add_item_failed'));
            }
        }
    };

    const handleClose = () => {
        setFormData({ content: '', link: '' });
        setError('');
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={t('modals.add_item.title')}>
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <div className="mb-4">
                    <label className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2">
                        {t('modals.add_item.content_label')} <span className="text-error-600 dark:text-error-400">*</span>
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            id="content"
                            name="content"
                            value={formData.content}
                            onChange={handleChange}
                            placeholder={t('modals.add_item.content_placeholder')}
                            required
                            autoFocus
                            className="w-full px-4 py-2 pr-10 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100"
                        />
                        <div className="absolute top-1/2 right-2 -translate-y-1/2">
                            <EmojiPicker onEmojiClick={handleEmojiSelect} />
                        </div>
                    </div>
                </div>

                <div className="mb-6">
                    <Input
                        label={t('modals.add_item.link_label')}
                        type="url"
                        id="link"
                        name="link"
                        value={formData.link}
                        onChange={handleChange}
                        placeholder={t('modals.add_item.link_placeholder')}
                    />
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                        {t('modals.add_item.link_help')}
                    </p>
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
                        disabled={loading || !formData.content.trim()}
                        className="flex-1"
                    >
                        {loading ? t('modals.add_item.submitting') : t('modals.add_item.submit')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default AddItemModal;
