import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { listsAPI } from '../services/api';
import { useAdaptivePolling } from '../hooks/useAdaptivePolling';
import CreateListModal from '../components/CreateListModal';
import AuthModal from '../components/AuthModal';
import ProfileDropdown from '../components/ProfileDropdown';
import LanguageSwitcher from '../components/LanguageSwitcher';
import DarkModeToggle from '../components/DarkModeToggle';
import { Button, Card, Alert } from '../components/ui';

const formatOwnerName = (createdBy) =>
    [createdBy?.first_name, createdBy?.last_name].filter(Boolean).join(' ').trim();

const ListGrid = ({ lists, title, emptyMessage, isPreviewMode }) => {
    const { t } = useTranslation();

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
                {lists.map((list) => {
                    const ownerName = formatOwnerName(list.created_by);
                    const cardContent = (
                        <Card variant="hover" className="p-6 h-full flex flex-col">
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="text-xl font-bold text-neutral-900 dark:text-neutral-50 line-clamp-1" title={list.title}>
                                    {list.title}
                                </h3>
                            </div>
                            <p className="text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2 flex-grow">
                                {list.description || t('dashboard.no_description')}
                            </p>
                            <div className="flex justify-between items-center text-sm text-neutral-500 dark:text-neutral-400 mt-auto pt-4 border-t border-neutral-100 dark:border-neutral-400">
                                <span className="flex items-center gap-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                    {list.items_count || 0} {t('dashboard.items')}
                                </span>
                                {ownerName && (
                                    <span className="text-xs text-neutral-400 dark:text-neutral-500 truncate max-w-[50%]" title={ownerName}>
                                        {ownerName}
                                    </span>
                                )}
                            </div>
                        </Card>
                    );

                    return isPreviewMode ? (
                        <div key={list.id}>{cardContent}</div>
                    ) : (
                        <Link key={list.id} to={`/list/${list.id}`}>
                            {cardContent}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
};

const Dashboard = () => {
    const { user, isAuthenticated } = useAuth();
    const [lists, setLists] = useState([]);
    const [loading, setLoading] = useState(() => Boolean(isAuthenticated));
    const [loadFailed, setLoadFailed] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();

    const previewLists = useMemo(
        () => [
            {
                id: 'preview-1',
                title: t('dashboard.preview.birthday_title'),
                description: t('dashboard.preview.birthday_desc'),
                items_count: 12,
                visibility: 'private',
            },
            {
                id: 'preview-2',
                title: t('dashboard.preview.christmas_title'),
                description: t('dashboard.preview.christmas_desc'),
                items_count: 8,
                visibility: 'private',
            },
            {
                id: 'preview-3',
                title: t('dashboard.preview.groceries_title'),
                description: t('dashboard.preview.groceries_desc'),
                items_count: 25,
                visibility: 'private',
            },
            {
                id: 'preview-4',
                title: t('dashboard.preview.gadgets_title'),
                description: t('dashboard.preview.gadgets_desc'),
                items_count: 15,
                visibility: 'private',
            },
        ],
        [t],
    );

    useEffect(() => {
        document.title = `efli - ${t('dashboard.title')}`;
    }, [i18n.resolvedLanguage, i18n.language, t]);

    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        const controller = new AbortController();

        listsAPI
            .getLists({ scope: 'mine', signal: controller.signal })
            .then((data) => {
                if (controller.signal.aborted) return;
                setLists(Array.isArray(data) ? data : data?.results || []);
                setLoadFailed(false);
            })
            .catch((err) => {
                if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return;
                setLoadFailed(true);
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => {
            controller.abort();
        };
    }, [isAuthenticated]);

    const pollLists = useCallback(async (signal) => {
        const data = await listsAPI.getLists({ scope: 'mine', signal });
        if (signal?.aborted) return;
        setLists(Array.isArray(data) ? data : data?.results || []);
    }, []);

    useAdaptivePolling(pollLists, {
        enabled: isAuthenticated,
        paused: showCreateModal,
        intervalMs: 25000,
        resetKey: user?.id || 'anon',
    });

    const handleListCreated = (newList) => {
        setLists((prev) => [newList, ...prev]);
    };

    const isPreviewMode = !isAuthenticated;
    const myLists = isAuthenticated ? lists.filter((l) => l.created_by?.id === user?.id) : [];
    const sharedLists = isAuthenticated ? lists.filter((l) => l.is_shared && l.created_by?.id !== user?.id) : [];

    if (isAuthenticated && loading) {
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
            <div className="bg-neutral-100 dark:bg-neutral-800 shadow-md relative z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <button type="button" onClick={() => navigate('/')} className="cursor-pointer hover:opacity-80 transition -my-2">
                            <img
                                src="/efli_logo.png"
                                alt="efli"
                                className="h-20 w-20 object-contain dark:hidden"
                            />
                            <img
                                src="/efli_logo_dark_mode.png"
                                alt="efli"
                                className="h-20 w-20 object-contain hidden dark:block"
                            />
                        </button>
                    </div>
                    <div className="flex items-center gap-4">
                        <DarkModeToggle />
                        <LanguageSwitcher />
                        {isAuthenticated && <ProfileDropdown />}
                    </div>
                </div>
            </div>

            <div className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 ${isPreviewMode ? 'blur-[1px] pointer-events-none select-none' : ''}`}>
                {loadFailed && <Alert variant="error" className="mb-4">{t('list_detail.errors.load_failed')}</Alert>}

                {isAuthenticated && (
                    <div className="mb-8 flex justify-end">
                        <Button
                            variant="primary"
                            onClick={() => setShowCreateModal(true)}
                            icon={
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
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

                        {sharedLists.length > 0 && <hr className="my-8 border-neutral-200 dark:border-neutral-400" />}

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
                        lists={previewLists}
                        title={t('dashboard.featured_lists')}
                        emptyMessage={t('dashboard.empty_featured')}
                        isPreviewMode={true}
                    />
                )}
            </div>

            {isPreviewMode && (
                <AuthModal
                    isOpen={true}
                    onClose={() => navigate('/')}
                    initialMode="login"
                />
            )}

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
