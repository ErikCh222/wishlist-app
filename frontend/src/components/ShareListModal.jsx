import React, { useState, useEffect } from 'react';
import { listsAPI } from '../services/api';
import Modal from './Modal';
import { Button, Input, Alert } from './ui';

const ShareListModal = ({ isOpen, onClose, list, onUpdate }) => {
    const [visibility, setVisibility] = useState(list?.visibility || 'private');
    const [collaboratorInput, setCollaboratorInput] = useState('');
    const [roleInput, setRoleInput] = useState('viewer');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [collaborators, setCollaborators] = useState(list?.collaborators || []);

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
            setSuccess('Visibility updated successfully');
        } catch (err) {
            setError('Failed to update visibility');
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
            setSuccess('Collaborator added successfully');

            // Notify parent
            onUpdate({ ...list, collaborators: updatedCollaborators });
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to add collaborator');
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveCollaborator = async (userId) => {
        if (!confirm('Are you sure you want to remove this collaborator?')) return;

        setLoading(true);
        setError('');
        setSuccess('');

        try {
            await listsAPI.removeCollaborator(list.id, userId);

            // Update local state
            const updatedCollaborators = collaborators.filter(c => c.user.id !== userId);
            setCollaborators(updatedCollaborators);
            setSuccess('Collaborator removed successfully');

            // Notify parent
            onUpdate({ ...list, collaborators: updatedCollaborators });
        } catch (err) {
            setError('Failed to remove collaborator');
        } finally {
            setLoading(false);
        }
    };

    const copyLink = () => {
        const url = `${window.location.origin}/list/${list.id}`;
        navigator.clipboard.writeText(url);
        setSuccess('Link copied to clipboard!');
        setTimeout(() => setSuccess(''), 3000);
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Share List">
            <div className="space-y-6">
                {error && <Alert variant="error">{error}</Alert>}
                {success && <Alert variant="success">{success}</Alert>}

                {/* Visibility Section */}
                <div>
                    <h4 className="text-lg font-semibold mb-2 text-gray-800">Visibility</h4>
                    <select
                        value={visibility}
                        onChange={handleVisibilityChange}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        disabled={loading}
                    >
                        <option value="private">Private - Only me</option>
                        <option value="friends">Friends Only - Friends can view</option>
                        <option value="public">Public - Anyone with link can view</option>
                    </select>
                </div>

                {/* Public Link Section */}
                {visibility === 'public' && (
                    <div>
                        <h4 className="text-lg font-semibold mb-2 text-gray-800">Public Link</h4>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                readOnly
                                value={`${window.location.origin}/list/${list?.id}`}
                                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg bg-gray-50 text-gray-600"
                            />
                            <Button variant="outline" onClick={copyLink}>
                                Copy
                            </Button>
                        </div>
                    </div>
                )}

                <hr className="border-gray-200" />

                {/* Collaborators Section */}
                <div>
                    <h4 className="text-lg font-semibold mb-2 text-gray-800">Collaborators</h4>
                    <p className="text-sm text-gray-600 mb-4">
                        Collaborators can view and edit items in this list.
                    </p>

                    {/* Add Collaborator Form */}
                    <form onSubmit={handleAddCollaborator} className="flex gap-2 mb-4 items-start">
                        <div className="flex-1 space-y-2">
                            <Input
                                placeholder="Enter username or email"
                                value={collaboratorInput}
                                onChange={(e) => setCollaboratorInput(e.target.value)}
                                className="mb-0"
                            />
                        </div>
                        <div className="w-32">
                            <select
                                value={roleInput}
                                onChange={(e) => setRoleInput(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white h-[42px]"
                            >
                                <option value="viewer">Viewer</option>
                                <option value="editor">Editor</option>
                            </select>
                        </div>
                        <Button type="submit" variant="primary" disabled={loading || !collaboratorInput.trim()} className="h-[42px]">
                            Add
                        </Button>
                    </form>

                    {/* Collaborators List */}
                    <div className="space-y-2">
                        {collaborators.length === 0 ? (
                            <p className="text-gray-500 text-sm italic">No collaborators yet.</p>
                        ) : (
                            collaborators.map((collaborator) => (
                                <div key={collaborator.id} className="flex justify-between items-center bg-gray-50 p-3 rounded-lg">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-sm">
                                            {collaborator.user.username[0].toUpperCase()}
                                        </div>
                                        <div>
                                            <div className="font-medium text-gray-900">{collaborator.user.username}</div>
                                            <div className="text-xs text-gray-500 capitalize">{collaborator.role}</div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleRemoveCollaborator(collaborator.user.id)}
                                        className="text-red-500 hover:text-red-700 text-sm font-medium"
                                        disabled={loading}
                                    >
                                        Remove
                                    </button>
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
