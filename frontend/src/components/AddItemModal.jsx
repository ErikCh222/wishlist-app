import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import EmojiPicker from './EmojiPicker';
import { Button, Input, Alert } from './ui';
import { getErrorMessage } from '../utils/errorUtils';
import { getSafeExternalUrl, isValidHttpUrl } from '../utils/urlUtils';

const createTempItemId = () =>
    `temp-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 11)}`;

const AddItemModal = ({
    isOpen,
    onClose,
    onItemAdded,
    onItemReplace,
    onItemRemoveLocal,
    onError,
    listId,
    listsAPI,
}) => {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        content: '',
        link: '',
    });
    const [error, setError] = useState('');

    const handleChange = (e) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    };

    const handleEmojiSelect = (emoji) => {
        setFormData((prev) => ({
            ...prev,
            content: prev.content + emoji,
        }));
    };

    const handleClose = () => {
        setFormData({ content: '', link: '' });
        setError('');
        onClose();
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const trimmedContent = formData.content.trim();
        const trimmedLink = formData.link.trim();

        if (!trimmedContent) {
            setError(t('modals.add_item.errors.content_required'));
            return;
        }

        if (!isValidHttpUrl(trimmedLink)) {
            setError(t('modals.add_item.errors.invalid_link'));
            return;
        }

        const normalizedLink = trimmedLink ? getSafeExternalUrl(trimmedLink) : null;
        const tempId = createTempItemId();
        const tempItem = {
            id: tempId,
            content: trimmedContent,
            link: normalizedLink,
            is_completed: false,
            is_taken: false,
            taken_by: null,
        };

        onItemAdded(tempItem);
        handleClose();

        try {
            const newItem = await listsAPI.addItem(listId, {
                content: trimmedContent,
                link: normalizedLink,
            });

            if (onItemReplace) {
                onItemReplace(tempId, newItem);
            }
        } catch (err) {
            if (onItemRemoveLocal) {
                onItemRemoveLocal(tempId);
            }
            if (onError) {
                onError(getErrorMessage(err.response?.data, t, 'list_detail.errors.add_item_failed'));
            }
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={handleClose} title={t('modals.add_item.title')}>
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <div className="mb-4">
                    <label htmlFor="add-item-content" className="block text-neutral-700 dark:text-neutral-300 font-semibold mb-2">
                        {t('modals.add_item.content_label')} <span className="text-error-600 dark:text-error-400">*</span>
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            id="add-item-content"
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
                        id="add-item-link"
                        name="link"
                        value={formData.link}
                        onChange={handleChange}
                        placeholder={t('modals.add_item.link_placeholder')}
                        containerClassName="mb-0"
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
                        className="flex-1"
                    >
                        {t('modals.common.cancel')}
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={!formData.content.trim()}
                        className="flex-1"
                    >
                        {t('modals.add_item.submit')}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default AddItemModal;
