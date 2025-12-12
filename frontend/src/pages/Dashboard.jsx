import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { listsAPI } from '../services/api';
import CreateListModal from '../components/CreateListModal';
import AuthModal from '../components/AuthModal';
import ProfileDropdown from '../components/ProfileDropdown';
import LanguageSwitcher from '../components/LanguageSwitcher';
import DarkModeToggle from '../components/DarkModeToggle';
import { Button, Card, Alert } from '../components/ui';
import { t } from 'i18next';
// Sample data for preview
const sampleLists = [
    {
        id: 'preview-1',
        title: '🎂 Birthday Wishlist',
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
        title: 'Grocery List',
        description: 'Weekly grocery list',
        items_count: 25,
        visibility: 'private',
        created_at: '2025-03-10T10:00:00Z',
    },

    {
        id: 'preview-4',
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
                <h2 className="text-xl font-bold text-neutral-800 dark:text-neutral-100 mb-4">{title}</h2>
                <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-sm p-8 text-center border border-neutral-100 dark:border-neutral-400">
                    <p className="text-neutral-500 dark:text-neutral-400">{emptyMessage}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="mb-12">
            <h2 className="text-xl font-bold text-neutral-800 dark:text-neutral-100 mb-4">{title}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {lists.map((list) => (
                    <Link key={list.id} to={isPreviewMode ? '#' : `/list/${list.id}`}>
                        <Card variant="hover" className="p-6 h-full flex flex-col">
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 line-clamp-1" title={list.title}>
                                    {list.title}
                                </h3>
                                {/* <span className={`px-2 py-1 rounded-full text-xs font-medium ${list.visibility === 'public' ? 'bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-400' :
                                    list.visibility === 'private' ? 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300' :
                                        'bg-primary-100 text-primary-800 dark:bg-primary-900/30 dark:text-primary-400'
                                    }`}>
                                    {list.visibility}
                                </span> */}
                            </div>
                            <p className="text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2 flex-grow">
                                {list.description || t('dashboard.no_description')}
                            </p>
                            <div className="flex justify-between items-center text-sm text-neutral-500 dark:text-neutral-400 mt-auto pt-4 border-t border-neutral-100 dark:border-neutral-400">
                                <span className="flex items-center gap-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                    {list.items_count || 0} {t('dashboard.items')}
                                </span>
                                {list.created_by && (
                                    <span className="text-xs text-neutral-400 dark:text-neutral-500" title={`Created by ${list.created_by.first_name && list.created_by.last_name
                                        ? `${list.created_by.first_name} ${list.created_by.last_name}`
                                        : (list.created_by.email || 'Unknown')
                                        }`}>
                                        {
                                            list.created_by.first_name && list.created_by.last_name
                                                ? `${list.created_by.first_name} ${list.created_by.last_name}`
                                                : (list.created_by.email || 'Unknown')
                                        }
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
    const [authMode, setAuthMode] = useState('login'); // 'signup' or 'login'
    const { user, logout, isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();

    useEffect(() => {
        // Set title based on language
        const currentLang = i18n.language;
        if (currentLang === 'sk' || currentLang === 'cz') {
            document.title = 'efli - Zoznamy';
        } else {
            document.title = 'efli - Lists';
        }
    }, [i18n.language]);

    useEffect(() => {
        if (isAuthenticated) {
            const controller = new AbortController();
            fetchLists(controller.signal);
            return () => controller.abort();
        } else {
            // Show preview for unauthenticated users
            setLoading(false);
            setShowAuthModal(true);
        }
    }, [isAuthenticated]);

    const fetchLists = async (signal) => {
        try {
            const data = await listsAPI.getLists({ signal });
            setLists(data);
            setError('');
        } catch (err) {
            if (err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
                console.log('Fetch canceled');
                return;
            }
            setError('Failed to load lists');
            console.error(err);
        } finally {
            if (!signal?.aborted) {
                setLoading(false);
            }
        }
    };

    const handleListCreated = (newList) => {
        setLists([newList, ...lists]);
    };


    const isPreviewMode = !isAuthenticated;

    // Filter lists
    const myLists = isAuthenticated ? lists.filter(l => l.created_by?.id === user?.id) : [];
    const sharedLists = isAuthenticated ? lists.filter(l => l.created_by?.id !== user?.id && l.collaborators?.some(c => c.user?.id === user?.id)) : [];

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-500 mx-auto mb-4"></div>
                    <div className="text-xl text-neutral-600 dark:text-neutral-300">{t('dashboard.loading')}</div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800 relative">
            {/* Header */}
            <div className={`bg-neutral-100 dark:bg-neutral-800 shadow-md ${isPreviewMode ? 'blur-[1px] pointer-events-none' : ''}`}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <button onClick={() => navigate('/')} className="cursor-pointer hover:opacity-80 transition -my-2">
                            <img
                                src="/efli_logo.png"
                                alt="EFLI"
                                className="h-20 w-20 object-contain dark:hidden"
                            />
                            <img
                                src="/efli_logo_dark_mode.png"
                                alt="EFLI"
                                className="h-20 w-20 object-contain hidden dark:block"
                            />
                        </button>
                        {/* <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">{t('dashboard.title')}</h1> */}
                    </div>
                    <div className="flex items-center gap-4">
                        <DarkModeToggle />
                        <LanguageSwitcher />
                        {isAuthenticated && (
                            <ProfileDropdown />
                        )}
                    </div>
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
                            {t('dashboard.create_button')}
                        </Button>
                    </div>
                )}

                {isAuthenticated ? (
                    <>
                        <ListGrid
                            lists={myLists}
                            title={t('dashboard.my_lists')}
                            emptyMessage={t('dashboard.empty_my_lists')}
                        />

                        {(sharedLists.length > 0) && <hr className="my-8 border-neutral-200 dark:border-neutral-400" />}

                        {sharedLists.length > 0 && (
                            <ListGrid
                                lists={sharedLists}
                                title={t('dashboard.shared_lists')}
                                emptyMessage={t('dashboard.empty_shared_lists')}
                            />
                        )}
                    </>
                ) : (
                    <ListGrid
                        lists={sampleLists}
                        title={t('dashboard.featured_lists')}
                        emptyMessage={t('dashboard.empty_featured')}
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
