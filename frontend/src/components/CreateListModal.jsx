import React, { useState } from 'react';
import { listsAPI } from '../services/api';
import Modal from '../components/Modal';
import { Button, Input, Alert } from './ui';
import { useAuth } from '../context/AuthContext';

const CreateListModal = ({ isOpen, onClose, onListCreated }) => {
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
        <Modal isOpen={isOpen} onClose={onClose} title="Create New Wishlist">
            <form onSubmit={handleSubmit}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                <Input
                    label="Title"
                    type="text"
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    placeholder="e.g., Birthday Wishlist"
                    required
                />

                <div className="mb-4">
                    <label className="block text-gray-700 font-semibold mb-2" htmlFor="description">
                        Description
                    </label>
                    <textarea
                        id="description"
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Optional description..."
                        rows="3"
                    />
                </div>

                <div className="mb-6">
                    <label className="block text-gray-700 font-semibold mb-2" htmlFor="visibility">
                        Visibility
                    </label>
                    <select
                        id="visibility"
                        name="visibility"
                        value={formData.visibility}
                        onChange={handleChange}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="private">Private - Only me</option>
                        <option value="friends">Friends Only</option>
                        <option value="public" disabled={!canCreatePublic}>
                            Public - Everyone {!canCreatePublic && '(Requires Public Profile)'}
                        </option>
                    </select>
                    {!canCreatePublic && (
                        <p className="text-xs text-gray-500 mt-1">
                            * To create public lists, your profile visibility must be set to Public.
                        </p>
                    )}
                </div>

                <div className="flex gap-3">
                    <Button
                        type="button"
                        onClick={onClose}
                        variant="outline"
                        disabled={loading}
                        className="flex-1"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={loading}
                        className="flex-1"
                    >
                        {loading ? 'Creating...' : 'Create List'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
};

export default CreateListModal;
