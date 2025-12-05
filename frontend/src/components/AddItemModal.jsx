import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import EmojiPicker from './EmojiPicker';
import { Button, Input, Alert } from './ui';

const AddItemModal = ({ isOpen, onClose, onItemAdded, listId, listsAPI }) => {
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
            setError('Item content is required');
            return;
        }

        setLoading(true);
        try {
            const newItem = await listsAPI.addItem(listId, {
                content: formData.content,
                link: formData.link || null
            });
            setFormData({ content: '', link: '' });
            onItemAdded(newItem);
            onClose();
        } catch (err) {
            setError(err.response?.data?.detail || 'Failed to add item');
            console.error('Add item error:', err);
        } finally {
            setLoading(false);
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

                <div className="relative mb-4">
                    <Input
                        label={t('modals.add_item.content_label')}
                        type="text"
                        id="content"
                        name="content"
                        value={formData.content}
                        onChange={handleChange}
                        placeholder={t('modals.add_item.content_placeholder')}
                        required
                        autoFocus
                        className="pr-10"
                    />
                    <div className="absolute bottom-2 right-2">
                        <EmojiPicker onEmojiClick={handleEmojiSelect} />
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
