import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { itemsAPI, listsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAdaptivePolling } from '../hooks/useAdaptivePolling';
import AddItemModal from '../components/AddItemModal';
import ShareListModal from '../components/ShareListModal';
import ConfirmationModal from '../components/ConfirmationModal';
import AuthModal from '../components/AuthModal';
import ListDetailHeader from '../components/list/ListDetailHeader';
import SortableWishlistItem from '../components/list/SortableWishlistItem';
import { Alert, Button } from '../components/ui';
import { getErrorMessage } from '../utils/errorUtils';
import { getListShareToken, isValidShareToken, setListShareToken } from '../utils/storage';
import { getSafeExternalUrl, isValidHttpUrl } from '../utils/urlUtils';

const sortWishlistItems = (listItems) =>
    [...listItems].sort((a, b) => {
        if (a.is_completed && !b.is_completed) return 1;
        if (!a.is_completed && b.is_completed) return -1;
        return 0;
    });

const ListDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const { t } = useTranslation();
    const { isAuthenticated, user } = useAuth();

    const [list, setList] = useState(null);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showAddModal, setShowAddModal] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);
    const [showAuthModal, setShowAuthModal] = useState(false);

    const [editingItem, setEditingItem] = useState(null);
    const [editContent, setEditContent] = useState('');
    const [editLink, setEditLink] = useState('');

    const [isEditingList, setIsEditingList] = useState(false);
    const [editListTitle, setEditListTitle] = useState('');
    const [editListDescription, setEditListDescription] = useState('');

    const [selectedItemId, setSelectedItemId] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [pendingMutations, setPendingMutations] = useState(0);
    const pendingMutationsRef = useRef(0);
    const joinedShareKeyRef = useRef(null);
    const tRef = useRef(t);

    useEffect(() => {
        tRef.current = t;
    }, [t]);

    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => {},
        loading: false,
    });

    const queryShareToken = searchParams.get('share_token');
    const stateShareToken = location.state?.shareToken;
    const alreadyJoined = Boolean(location.state?.joined);
    const shareToken = useMemo(() => {
        if (isValidShareToken(queryShareToken)) return queryShareToken.trim();
        if (isValidShareToken(stateShareToken)) return stateShareToken.trim();
        return getListShareToken(id);
    }, [id, queryShareToken, stateShareToken]);

    useEffect(() => {
        if (id && isValidShareToken(shareToken)) {
            setListShareToken(id, shareToken);
        }
    }, [id, shareToken]);

    const beginMutation = useCallback(() => {
        pendingMutationsRef.current += 1;
        setPendingMutations((count) => count + 1);
    }, []);

    const endMutation = useCallback(() => {
        pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
        setPendingMutations((count) => Math.max(0, count - 1));
    }, []);

    const isOwner = Boolean(list && user && list.created_by?.id === user.id);
    const collaborator = list?.collaborators?.find((c) => c.user?.id === user?.id);
    const isEditor = Boolean(isOwner || collaborator?.role === 'editor');

    const sortedItems = useMemo(() => sortWishlistItems(items), [items]);
    const sortedItemIds = useMemo(() => sortedItems.map((item) => item.id), [sortedItems]);
    const hasTempItems = useMemo(
        () => items.some((item) => String(item.id).startsWith('temp-')),
        [items],
    );

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 400, tolerance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    useEffect(() => {
        document.title = list?.title ? `efli - ${list.title}` : 'efli';
    }, [list?.title]);

    useEffect(() => {
        const controller = new AbortController();

        const loadInitialList = async () => {
            try {
                // If an anonymous visitor viewing a shared list signs in, automatically
                // complete `joinViaLink` so they become a collaborator on the list.
                if (isAuthenticated && user?.id && shareToken) {
                    const joinKey = `${user.id}:${id}:${shareToken}`;
                    if (alreadyJoined) {
                        joinedShareKeyRef.current = joinKey;
                    } else if (joinedShareKeyRef.current !== joinKey) {
                        joinedShareKeyRef.current = joinKey;
                        try {
                            await listsAPI.joinViaLink(shareToken, { signal: controller.signal });
                        } catch {
                            // Proceed with list retrieval even if join link was disabled or user is owner.
                        }
                    }
                }

                const listData = await listsAPI.getList(id, {
                    shareToken,
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                setList(listData);
                setItems(listData.items || []);
                setError('');
            } catch (err) {
                if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return;
                const status = err.response?.status;
                if (!isAuthenticated && (status === 401 || status === 403)) {
                    navigate('/dashboard');
                } else {
                    setError(tRef.current('list_detail.errors.load_failed'));
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        loadInitialList();

        return () => {
            controller.abort();
        };
    }, [id, isAuthenticated, user?.id, shareToken, alreadyJoined, navigate]);

    const pollListDetails = useCallback(
        async (signal) => {
            const listData = await listsAPI.getList(id, { shareToken, signal });
            if (signal?.aborted) return;
            setList(listData);
            setItems((prev) => (pendingMutationsRef.current > 0 ? prev : listData.items || []));
        },
        [id, shareToken],
    );

    useAdaptivePolling(pollListDetails, {
        enabled: Boolean(!loading && list),
        paused:
            isDragging ||
            editingItem !== null ||
            isEditingList ||
            hasTempItems ||
            pendingMutations > 0,
        intervalMs: 25000,
        resetKey: `${id}:${isAuthenticated}:${shareToken || ''}`,
    });

    const handleDragStart = () => setIsDragging(true);
    const handleDragCancel = () => setIsDragging(false);

    const handleDragEnd = async (event) => {
        setIsDragging(false);
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        if (hasTempItems || String(active.id).startsWith('temp-') || String(over.id).startsWith('temp-')) {
            return;
        }

        const oldIndex = sortedItems.findIndex((item) => item.id === active.id);
        const newIndex = sortedItems.findIndex((item) => item.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return;

        const previousItems = sortedItems;
        const reordered = arrayMove(sortedItems, oldIndex, newIndex).map((item, index) => ({
            ...item,
            position: index,
        }));
        setItems(reordered);

        const itemPositions = reordered.map((item, index) => ({
            id: item.id,
            position: index,
        }));

        beginMutation();
        try {
            await listsAPI.reorderItems(id, itemPositions);
        } catch {
            setItems(previousItems);
            setError(t('list_detail.errors.update_item_failed'));
        } finally {
            endMutation();
        }
    };

    const handleItemAdded = useCallback((newItem) => {
        setItems((prev) => [...prev, newItem]);
    }, []);

    const handleItemReplace = useCallback((tempId, newItem) => {
        setItems((prev) => prev.map((item) => (item.id === tempId ? newItem : item)));
    }, []);

    const handleItemRemoveLocal = useCallback((itemId) => {
        setItems((prev) => prev.filter((item) => item.id !== itemId));
    }, []);

    const handleEditItem = async (itemId) => {
        const trimmedContent = editContent.trim();
        const trimmedLink = editLink.trim();
        if (!trimmedContent) return;

        if (!isValidHttpUrl(trimmedLink)) {
            setError(t('modals.add_item.errors.invalid_link'));
            return;
        }

        const normalizedLink = trimmedLink ? getSafeExternalUrl(trimmedLink) : null;

        beginMutation();
        try {
            const updatedItem = await itemsAPI.updateItem(itemId, {
                content: trimmedContent,
                link: normalizedLink,
            });
            setItems((prev) => prev.map((item) => (item.id === itemId ? updatedItem : item)));
            setEditingItem(null);
            setEditContent('');
            setEditLink('');
        } catch (err) {
            setError(getErrorMessage(err.response?.data, t, 'list_detail.errors.update_item_failed'));
        } finally {
            endMutation();
        }
    };

    const handleDeleteItem = useCallback(
        async (itemId) => {
            const existingIndex = items.findIndex((item) => item.id === itemId);
            const removedEntry = existingIndex !== -1
                ? { item: items[existingIndex], index: existingIndex }
                : null;

            setItems((prev) => prev.filter((item) => item.id !== itemId));
            setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: () => {}, loading: false });

            beginMutation();
            try {
                await itemsAPI.deleteItem(itemId);
            } catch {
                if (removedEntry) {
                    setItems((prev) => {
                        if (prev.some((i) => i.id === removedEntry.item.id)) return prev;
                        const copy = [...prev];
                        copy.splice(Math.min(removedEntry.index, copy.length), 0, removedEntry.item);
                        return copy;
                    });
                }
                setError(t('list_detail.errors.delete_item_failed'));
            } finally {
                endMutation();
            }
        },
        [items, beginMutation, endMutation, t],
    );

    const confirmDeleteItem = (itemId) => {
        setConfirmModal({
            isOpen: true,
            title: t('list_detail.delete_item_confirm_title'),
            message: t('list_detail.delete_item_confirm_msg'),
            onConfirm: () => handleDeleteItem(itemId),
            loading: false,
        });
    };

    const handleToggleComplete = async (item) => {
        if (!isEditor) return;

        const nextCompleted = !item.is_completed;
        setItems((prev) =>
            prev.map((i) => (i.id === item.id ? { ...i, is_completed: nextCompleted } : i)),
        );

        beginMutation();
        try {
            const updated = await itemsAPI.updateItem(item.id, { is_completed: nextCompleted });
            setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
        } catch {
            setItems((prev) =>
                prev.map((i) => (i.id === item.id ? { ...i, is_completed: item.is_completed } : i)),
            );
            setError(t('list_detail.errors.update_item_failed'));
        } finally {
            endMutation();
        }
    };

    const startEdit = (item) => {
        setEditingItem(item.id);
        setEditContent(item.content);
        setEditLink(item.link || '');
    };

    const cancelEdit = () => {
        setEditingItem(null);
        setEditContent('');
        setEditLink('');
    };

    const startEditList = () => {
        if (!list) return;
        setIsEditingList(true);
        setEditListTitle(list.title);
        setEditListDescription(list.description || '');
    };

    const cancelEditList = () => {
        setIsEditingList(false);
        setEditListTitle('');
        setEditListDescription('');
    };

    const handleUpdateList = async () => {
        const trimmedTitle = editListTitle.trim();
        if (!trimmedTitle) return;

        try {
            const updatedList = await listsAPI.updateList(id, {
                title: trimmedTitle,
                description: editListDescription,
            });
            setList((prev) => (prev ? { ...prev, ...updatedList } : updatedList));
            setIsEditingList(false);
        } catch {
            setError(t('list_detail.errors.update_list_failed'));
        }
    };

    const handleTakeItem = async (itemId) => {
        if (!isAuthenticated || !user) {
            setShowAuthModal(true);
            return;
        }

        const previousSnapshot = items.find((item) => item.id === itemId);
        if (!previousSnapshot) return;

        const optimisticTaker = {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
        };

        setItems((prev) =>
            prev.map((item) =>
                item.id === itemId
                    ? { ...item, taken_by: optimisticTaker, is_taken: true }
                    : item,
            ),
        );

        beginMutation();
        try {
            const updated = await itemsAPI.takeItem(itemId, { shareToken });
            setItems((prev) => prev.map((item) => (item.id === itemId ? updated : item)));
        } catch (err) {
            setItems((prev) =>
                prev.map((item) => (item.id === itemId ? previousSnapshot : item)),
            );
            setError(getErrorMessage(err.response?.data, t, 'list_detail.errors.take_item_failed'));
            if (err.response?.status === 409) {
                pollListDetails().catch(() => {});
            }
        } finally {
            endMutation();
        }
    };

    const handleUntakeItem = async (itemId) => {
        const previousSnapshot = items.find((item) => item.id === itemId);
        if (!previousSnapshot) return;

        setItems((prev) =>
            prev.map((item) =>
                item.id === itemId
                    ? { ...item, taken_by: null, is_taken: false }
                    : item,
            ),
        );

        beginMutation();
        try {
            const updated = await itemsAPI.untakeItem(itemId, { shareToken });
            setItems((prev) => prev.map((item) => (item.id === itemId ? updated : item)));
        } catch (err) {
            setItems((prev) =>
                prev.map((item) => (item.id === itemId ? previousSnapshot : item)),
            );
            setError(getErrorMessage(err.response?.data, t, 'list_detail.errors.untake_item_failed'));
        } finally {
            endMutation();
        }
    };

    const handleDeleteList = async () => {
        setConfirmModal((prev) => ({ ...prev, loading: true }));
        try {
            await listsAPI.deleteList(id);
            navigate('/dashboard');
        } catch (err) {
            setError(getErrorMessage(err.response?.data, t, 'list_detail.errors.delete_list_failed'));
            setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: () => {}, loading: false });
        }
    };

    const confirmDeleteList = () => {
        setConfirmModal({
            isOpen: true,
            title: t('list_detail.delete_list_confirm_title'),
            message: t('list_detail.delete_list_confirm_msg'),
            onConfirm: handleDeleteList,
            loading: false,
        });
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-500 mx-auto mb-4"></div>
                    <div className="text-xl text-neutral-600 dark:text-neutral-400">{t('dashboard.loading')}</div>
                </div>
            </div>
        );
    }

    if (!list) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-neutral-700 dark:text-neutral-300 mb-4">{t('list_detail.list_not_found')}</h2>
                    <Button variant="primary" onClick={() => navigate('/dashboard')}>
                        {t('list_detail.back_to_dashboard')}
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800">
            <ListDetailHeader
                list={list}
                itemsCount={items.length}
                isAuthenticated={isAuthenticated}
                isOwner={isOwner}
                isEditor={isEditor}
                isEditingList={isEditingList}
                editListTitle={editListTitle}
                editListDescription={editListDescription}
                onEditTitleChange={setEditListTitle}
                onEditDescriptionChange={setEditListDescription}
                onStartEditList={startEditList}
                onCancelEditList={cancelEditList}
                onSaveList={handleUpdateList}
                onOpenShare={() => setShowShareModal(true)}
                onConfirmDeleteList={confirmDeleteList}
                onNavigateHome={() => navigate('/')}
                onNavigateDashboard={() => navigate('/dashboard')}
            />

            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24">
                {error && (
                    <Alert variant="error" className="mb-4" onClose={() => setError('')}>
                        {error}
                    </Alert>
                )}

                {isEditor && (
                    <div className="fixed bottom-6 right-6 z-50">
                        <Button
                            variant="primary"
                            onClick={() => setShowAddModal(true)}
                            className="shadow-lg hover:shadow-xl transition-shadow"
                            icon={
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            }
                        >
                            {t('list_detail.add_item')}
                        </Button>
                    </div>
                )}

                <div className="space-y-3">
                    {sortedItems.length === 0 ? (
                        <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-12 text-center">
                            <svg className="w-24 h-24 text-neutral-300 dark:text-neutral-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <h3 className="text-xl font-semibold text-neutral-700 dark:text-neutral-300 mb-2">{t('list_detail.no_items_title')}</h3>
                            <p className="text-neutral-500 dark:text-neutral-400 mb-6">{t('list_detail.no_items_desc')}</p>
                            {isEditor && (
                                <Button variant="primary" onClick={() => setShowAddModal(true)}>
                                    {t('list_detail.add_first_item')}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragStart={handleDragStart}
                            onDragCancel={handleDragCancel}
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext
                                items={sortedItemIds}
                                strategy={verticalListSortingStrategy}
                            >
                                {sortedItems.map((item) => (
                                    <SortableWishlistItem
                                        key={item.id}
                                        item={item}
                                        user={user}
                                        isOwner={isOwner}
                                        isEditor={isEditor}
                                        isSelected={selectedItemId === item.id}
                                        onSelect={setSelectedItemId}
                                        isEditing={editingItem === item.id}
                                        editContent={editContent}
                                        editLink={editLink}
                                        onEditContentChange={setEditContent}
                                        onEditLinkChange={setEditLink}
                                        onStartEdit={startEdit}
                                        onCancelEdit={cancelEdit}
                                        onSaveEdit={handleEditItem}
                                        onToggleComplete={handleToggleComplete}
                                        onConfirmDelete={confirmDeleteItem}
                                        onTakeItem={handleTakeItem}
                                        onUntakeItem={handleUntakeItem}
                                    />
                                ))}
                            </SortableContext>
                        </DndContext>
                    )}
                </div>

                {!isOwner && sortedItems.length > 0 && (
                    <div className="flex items-center justify-center gap-2 mt-6 text-neutral-500 dark:text-neutral-400">
                        <svg className="w-5 h-5 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-sm italic text-center">
                            {t('list_detail.take_hint')}
                        </p>
                    </div>
                )}
            </div>

            <AddItemModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                onItemAdded={handleItemAdded}
                onItemReplace={handleItemReplace}
                onItemRemoveLocal={handleItemRemoveLocal}
                onError={(msg) => setError(msg)}
                listId={id}
                listsAPI={listsAPI}
            />

            {list && (
                <ShareListModal
                    isOpen={showShareModal}
                    onClose={() => setShowShareModal(false)}
                    list={list}
                    onUpdate={(updatedList) => setList((prev) => (prev ? { ...prev, ...updatedList } : updatedList))}
                />
            )}

            <ConfirmationModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                message={confirmModal.message}
                loading={confirmModal.loading}
            />

            <AuthModal
                isOpen={showAuthModal}
                onClose={() => setShowAuthModal(false)}
            />
        </div>
    );
};

export default ListDetail;
