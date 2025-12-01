import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { listsAPI } from '../services/api';
import CreateListModal from '../components/CreateListModal';
import AuthModal from '../components/AuthModal';
import { Button, Card, Alert } from '../components/ui';

// Sample data for preview
const sampleLists = [
    {
        id: 'preview-1',
        title: '🎂 Birthday 2024',
        description: 'Things I\'d love for my birthday',
        items_count: 12,
        visibility: 'friends',
        created_at: '2024-01-15T10:00:00Z',
    },
    {
        id: 'preview-2',
        title: '🎄 Christmas Wishlist',
        description: 'Holiday gift ideas for the family',
        items_count: 8,
        visibility: 'family',
        created_at: '2024-02-20T10:00:00Z',
    },
    {
        id: 'preview-3',
        title: '⚡ Dream Gadgets',
        description: 'Tech I want to own someday',
        items_count: 15,
        visibility: 'private',
        created_at: '2024-03-10T10:00:00Z',
    },
];

const ListGrid = ({ lists, title, emptyMessage, isPreviewMode }) => {
    if (lists.length === 0) {
        return (
            <div className="mb-12">
                <h2 className="text-xl font-bold text-gray-800 mb-4">{title}</h2>
                <div className="bg-white rounded-lg shadow-sm p-8 text-center border border-gray-100">
                    <p className="text-gray-500">{emptyMessage}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="mb-12">
            <h2 className="text-xl font-bold text-gray-800 mb-4">{title}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {lists.map((list) => (
                    <Link key={list.id} to={isPreviewMode ? '#' : `/list/${list.id}`}>
                        <Card variant="hover" className="p-6 h-full flex flex-col">
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="text-xl font-bold text-gray-900 line-clamp-1" title={list.title}>
                                    {list.title}
                                </h3>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${list.visibility === 'public' ? 'bg-green-100 text-green-800' :
                                        list.visibility === 'private' ? 'bg-gray-100 text-gray-800' :
                                            'bg-blue-100 text-blue-800'
                                    }`}>
                                    {list.visibility}
                                </span>
                            </div>
                            <p className="text-gray-600 mb-4 line-clamp-2 flex-grow">
                                {list.description || 'No description'}
                            </p>
                            <div className="flex justify-between items-center text-sm text-gray-500 mt-auto pt-4 border-t border-gray-100">
                                <span className="flex items-center gap-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                    {list.items_count || 0} items
                                </span>
                                {list.created_by && (
                                    <span className="text-xs text-gray-400" title={`Created by ${list.created_by.username || 'Unknown'}`}>
                                        By {list.created_by.username || 'Unknown'}
                                    </span>
                                )}
                            </div>
                        </Card>
                    </Link>
                ))}
            </div>
        </div>
    );
};

const Dashboard = () => {
    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showAuthModal, setShowAuthModal] = useState(false);
    const [authMode, setAuthMode] = useState('signup'); // 'signup' or 'login'
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (isAuthenticated) {
            fetchLists();
        } else {
            // Show preview for unauthenticated users
            setLoading(false);
            setShowAuthModal(true);
        }
    }, [isAuthenticated]);

    const fetchLists = async () => {
        try {
            const data = await listsAPI.getLists();
            setLists(data);
            setError('');
        } catch (err) {
            setError('Failed to load lists');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleListCreated = (newList) => {
        setLists([newList, ...lists]);
    };

    const handleLogout = async () => {
        await logout();
        setShowAuthModal(true);
        setAuthMode('login'); // Default to login on logout
    };

    const isPreviewMode = !isAuthenticated;

    // Filter lists
    const myLists = isAuthenticated ? lists.filter(l => l.created_by?.id === user?.id) : [];
    const sharedLists = isAuthenticated ? lists.filter(l => l.created_by?.id !== user?.id && l.collaborators?.some(c => c.user?.id === user?.id)) : [];
    const publicLists = isAuthenticated ? lists.filter(l => l.created_by?.id !== user?.id && !l.collaborators?.some(c => c.user?.id === user?.id)) : [];

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
                    <div className="text-xl text-gray-600">Loading your wishlists...</div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 relative">
            {/* Header */}
            <div className={`bg-white shadow-md ${isPreviewMode ? 'blur-[1px] pointer-events-none' : ''}`}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                        </svg>
                        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
                    </div>
                    {isAuthenticated && (
                        <div className="flex items-center gap-4">
                            <span className="text-gray-700 hidden sm:inline">
                                Welcome, <span className="font-semibold">{user?.first_name || user?.username}</span>!
                            </span>
                            <Link
                                to="/profile"
                                className="text-blue-600 hover:text-blue-800 font-semibold transition"
                            >
                                Profile
                            </Link>
                            <Button variant="danger" size="sm" onClick={handleLogout}>
                                Logout
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 ${isPreviewMode ? 'blur-[1px] pointer-events-none select-none' : ''}`}>
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                {/* Create Button */}
                {isAuthenticated && (
                    <div className="mb-8 flex justify-end">
                        <Button
                            variant="primary"
                            onClick={() => setShowCreateModal(true)}
                            icon={
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            }
                        >
                            Create New Wishlist
                        </Button>
                    </div>
                )}

                {isAuthenticated ? (
                    <>
                        <ListGrid
                            lists={myLists}
                            title="My Wishlists"
                            emptyMessage="You haven't created any wishlists yet."
                        />

                        {(sharedLists.length > 0 || publicLists.length > 0) && <hr className="my-8 border-gray-200" />}

                        {sharedLists.length > 0 && (
                            <ListGrid
                                lists={sharedLists}
                                title="Shared with Me"
                                emptyMessage="No lists have been shared with you."
                            />
                        )}

                        {publicLists.length > 0 && (
                            <ListGrid
                                lists={publicLists}
                                title="Public Wishlists"
                                emptyMessage="No public lists available."
                            />
                        )}
                    </>
                ) : (
                    <ListGrid
                        lists={sampleLists}
                        title="Featured Wishlists"
                        emptyMessage="No lists available."
                        isPreviewMode={true}
                    />
                )}
            </div>

            {/* Preview Overlay for Unauthenticated Users */}
            {isPreviewMode && (
                <div className="fixed inset-0 bg-black bg-opacity-20 backdrop-blur-[1px] z-40" />
            )}

            {/* Auth Modal */}
            {isPreviewMode && (
                <AuthModal
                    isOpen={showAuthModal}
                    onClose={() => { }} // Prevent closing
                    initialMode={authMode}
                />
            )}

            {/* Create List Modal (Authenticated Only) */}
            {isAuthenticated && (
                <CreateListModal
                    isOpen={showCreateModal}
                    onClose={() => setShowCreateModal(false)}
                    onListCreated={handleListCreated}
                />
            )}
        </div>
    );
};

export default Dashboard;
