import React, { useState } from 'react';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';

const AddItemModal = ({ isOpen, onClose, onItemAdded, listId, listsAPI }) => {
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
        <Modal isOpen={isOpen} onClose={handleClose} title="Add New Item">
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <Input
                    label="Item Description"
                    type="text"
                    id="content"
                    name="content"
                    value={formData.content}
                    onChange={handleChange}
                    placeholder="e.g., Wireless Headphones"
                    required
                    autoFocus
                />

                <div className="mb-6">
                    <Input
                        label="Link (optional)"
                        type="url"
                        id="link"
                        name="link"
                        value={formData.link}
                        onChange={handleChange}
                        placeholder="https://example.com/product"
                    />
                    <p className="text-sm text-gray-500 mt-1">
                        Add a link to the product page, image, or any relevant URL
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
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={loading || !formData.content.trim()}
                        className="flex-1"
                    >
                        {loading ? 'Adding...' : 'Add Item'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default AddItemModal;
