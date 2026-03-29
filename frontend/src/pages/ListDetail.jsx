import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { listsAPI, itemsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import AddItemModal from '../components/AddItemModal';
import ShareListModal from '../components/ShareListModal';
import ConfirmationModal from '../components/ConfirmationModal';
import AuthModal from '../components/AuthModal';
import ProfileDropdown from '../components/ProfileDropdown';
import EmojiPicker from '../components/EmojiPicker';
import { Button, Alert, Input } from '../components/ui';
import ReservationBadge from '../components/ReservationBadge';

// Sortable Item Wrapper Component
const SortableItem = ({ id, children, isEditor, isSelected, onSelect }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const handleClick = (e) => {
        // Don't toggle selection if clicking interactive elements
        if (e.target.closest('[data-drag-handle]')) return;
        if (e.target.closest('[data-checkbox]')) return;
        if (e.target.closest('[data-action-button]')) return;
        if (e.target.closest('button')) return;
        if (e.target.closest('input')) return;
        if (e.target.closest('textarea')) return;
        if (e.target.closest('a')) return;
        if (e.target.closest('[data-reservation-badge]')) return;

        onSelect(isSelected ? null : id);
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="flex gap-2 items-start min-w-0"
            onClick={handleClick}
        >
            {isEditor && isSelected && (
                <button
                    data-drag-handle
                    {...attributes}
                    {...listeners}
                    className="flex-shrink-0 mt-4 p-1 cursor-grab active:cursor-grabbing text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 touch-none animate-fadeIn"
                    title="Drag to reorder"
                >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
                    </svg>
                </button>
            )}
            <div className="flex-1 min-w-0">{children}</div>
        </div>
    );
};

const ListDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { t } = useTranslation();
    const { isAuthenticated, loading: authLoading, user } = useAuth();
    const [list, setList] = useState(null);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Modals state
    const [showAddModal, setShowAddModal] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);

    // Edit item state
    const [editingItem, setEditingItem] = useState(null);
    const [editContent, setEditContent] = useState('');
    const [editLink, setEditLink] = useState('');

    // Edit list details state
    const [isEditingList, setIsEditingList] = useState(false);
    const [editListTitle, setEditListTitle] = useState('');
    const [editListDescription, setEditListDescription] = useState('');

    // Confirmation Modal state
    const [confirmModal, setConfirmModal] = useState({
        isOpen: false,
        title: '',
        message: '',
        onConfirm: () => { },
        loading: false
    });

    const [showAuthModal, setShowAuthModal] = useState(false); // For public guests
    const [selectedItemId, setSelectedItemId] = useState(null); // For showing drag handle

    // Determine user role and permissions
    const isOwner = list && user && list.created_by.id === user.id;
    const collaborator = list?.collaborators?.find(c => c.user.id === user?.id);
    const isEditor = isOwner || (collaborator && collaborator.role === 'editor');
    const canTake = !isOwner; // Everyone except owner can take (guests trigger login)

    // Drag and drop sensors
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(TouchSensor, {
            activationConstraint: {
                delay: 400, // 400ms hold before drag starts
                tolerance: 5, // Allow 5px movement during delay
            },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    // Handle drag end with optimistic update
    const handleDragEnd = (event) => {
        const { active, over } = event;

        if (active.id !== over?.id) {
            const oldIndex = items.findIndex(item => item.id === active.id);
            const newIndex = items.findIndex(item => item.id === over.id);

            // Optimistic update - immediately update UI
            const newItems = arrayMove(items, oldIndex, newIndex);
            setItems(newItems);

            // Prepare position updates
            const itemPositions = newItems.map((item, index) => ({
                id: item.id,
                position: index
            }));

            // Fire and forget - save to backend in background
            listsAPI.reorderItems(id, itemPositions).catch(err => {
                console.error('Failed to save reorder:', err);
                // Optionally show a toast notification here
            });
        }
    };

    useEffect(() => {
        if (list?.title) {
            document.title = `efli - ${list.title}`;
        } else {
            document.title = 'efli';
        }
    }, [list]);

    useEffect(() => {
        fetchListDetails();
        
        const intervalId = setInterval(() => {
            fetchListDetails(true);
        }, 10000); // 10 seconds refresh
        
        return () => clearInterval(intervalId);
    }, [id, isAuthenticated, navigate]);

    const fetchListDetails = async (isBackground = false) => {
        try {
            const listData = await listsAPI.getList(id);
            setList(listData);
            setItems(listData.items || []);
            if (!isBackground) setError('');
        } catch (err) {
            if (!isAuthenticated && (err.response?.status === 401 || err.response?.status === 403)) {
                if (!isBackground) navigate('/dashboard');
            } else {
                if (!isBackground) setError(t('list_detail.errors.load_failed'));
                console.error(err);
            }
        } finally {
            if (!isBackground) setLoading(false);
        }
    };

    const handleItemAdded = (newItem) => {
        setItems([...items, newItem]);
    };

    const handleItemReplace = (tempId, newItem) => {
        setItems(current => current.map(item => item.id === tempId ? newItem : item));
    };

    const handleItemRemoveLocal = (itemId) => {
        setItems(current => current.filter(item => item.id !== itemId));
    };

    const handleEditItem = async (itemId) => {
        if (!editContent.trim()) return;

        try {
            const updatedItem = await itemsAPI.updateItem(itemId, {
                content: editContent,
                link: editLink || null

            });
            setItems(items.map(item => item.id === itemId ? updatedItem : item));
            setEditingItem(null);
            setEditContent('');
            setEditLink('');
        } catch (err) {
            setError(t('list_detail.errors.update_item_failed'));
            console.error(err);
        }
    };

    const confirmDeleteItem = (itemId) => {
        setConfirmModal({
            isOpen: true,
            title: t('list_detail.delete_item_confirm_title'),
            message: t('list_detail.delete_item_confirm_msg'),
            onConfirm: () => handleDeleteItem(itemId)
        });
    };

    const handleDeleteItem = async (itemId) => {
        // Optimistic update
        const originalItems = [...items];
        setItems(items.filter(item => item.id !== itemId));
        setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: () => { } });

        try {
            await itemsAPI.deleteItem(itemId);
        } catch (err) {
            // Revert on failure
            setItems(originalItems);
            setError(t('list_detail.errors.delete_item_failed'));
            console.error(err);
        }
    };

    const handleToggleComplete = async (item) => {
        if (!isEditor) return;

        // Optimistic update
        const originalItem = item;
        const updatedItem = { ...item, is_completed: !item.is_completed };
        setItems(items.map(i => i.id === item.id ? updatedItem : i));

        try {
            await itemsAPI.updateItem(item.id, {
                is_completed: !item.is_completed
            });
            // No need to update state again if consistent, but could do to ensure sync
        } catch (err) {
            // Revert on failure
            setItems(items.map(i => i.id === item.id ? originalItem : i));
            setError(t('list_detail.errors.update_item_failed'));
            console.error(err);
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
        setIsEditingList(true);
        setEditListTitle(list.title);
        setEditListDescription(list.description);
    };

    const cancelEditList = () => {
        setIsEditingList(false);
        setEditListTitle('');
        setEditListDescription('');
    };

    const handleUpdateList = async () => {
        if (!editListTitle.trim()) return;

        try {
            const updatedList = await listsAPI.updateList(id, {
                title: editListTitle,
                description: editListDescription
            });
            setList({ ...list, ...updatedList });
            setIsEditingList(false);
        } catch (err) {
            setError(t('list_detail.errors.update_list_failed'));
            console.error(err);
        }
    };

    const handleEmojiSelect = (emoji) => {
        setEditListDescription(prev => prev + emoji);
    };

    const handleTakeItem = async (itemId) => {
        if (!isAuthenticated) {
            setShowAuthModal(true);
            return;
        }

        // Optimistic update
        const originalItems = [...items];
        const itemIndex = items.findIndex(i => i.id === itemId);
        if (itemIndex === -1) return;

        const optimisticItem = {
            ...items[itemIndex],
            taken_by: user // Assume current user took it
        };

        const newItems = [...items];
        newItems[itemIndex] = optimisticItem;
        setItems(newItems);

        try {
            await itemsAPI.takeItem(itemId);
        } catch (err) {
            // Revert interaction
            setItems(originalItems);
            setError(t('list_detail.errors.take_item_failed'));
            console.error(err);
        }
    };

    const handleUntakeItem = async (itemId) => {
        // Optimistic update
        const originalItems = [...items];
        const itemIndex = items.findIndex(i => i.id === itemId);
        if (itemIndex === -1) return;

        const optimisticItem = {
            ...items[itemIndex],
            taken_by: null
        };

        const newItems = [...items];
        newItems[itemIndex] = optimisticItem;
        setItems(newItems);

        try {
            await itemsAPI.untakeItem(itemId);
        } catch (err) {
            // Revert interaction
            setItems(originalItems);
            setError(t('list_detail.errors.untake_item_failed'));
            console.error(err);
        }
    };

    const confirmDeleteList = () => {
        setConfirmModal({
            isOpen: true,
            title: t('list_detail.delete_list_confirm_title'),
            message: t('list_detail.delete_list_confirm_msg'),
            onConfirm: handleDeleteList
        });
    };

    const handleDeleteList = async () => {
        setConfirmModal(prev => ({ ...prev, loading: true }));
        try {
            await listsAPI.deleteList(id);
            navigate('/dashboard');
        } catch (err) {
            console.error('Delete failed:', err);
            setError(err.response?.data?.error || t('list_detail.errors.delete_list_failed'));
            setConfirmModal({ isOpen: false, title: '', message: '', onConfirm: () => { } });
        }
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
            {/* Header */}
            <div className="bg-neutral-100 dark:bg-neutral-800 shadow-md">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex justify-between items-center mb-2">
                        <div className="flex items-center gap-3">
                            <button onClick={() => navigate('/')} className="cursor-pointer hover:opacity-80 transition">
                                <img
                                    src="/efli_small_logo.png"
                                    alt="EFLI"
                                    className="h-8 w-8 object-contain"
                                />
                            </button>
                            <Button variant="ghost" onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                                {t('list_detail.back_to_dashboard')}
                            </Button>
                        </div>
                        {isAuthenticated && <ProfileDropdown />}
                    </div>
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                        <div className="flex-1 min-w-0 w-full">
                            {isEditingList ? (
                                <div className="space-y-3">
                                    <div className="relative mb-2">
                                        <Input
                                            value={editListTitle}
                                            onChange={(e) => setEditListTitle(e.target.value)}
                                            placeholder={t('modals.create_list.title_placeholder')}
                                            className="text-lg font-bold pr-10"
                                        />
                                        <div className="absolute top-1/2 -translate-y-1/2 right-2">
                                            <EmojiPicker onEmojiClick={(emoji) => setEditListTitle(prev => prev + emoji)} />
                                        </div>
                                    </div>
                                    <div className="relative">
                                        <textarea
                                            value={editListDescription}
                                            onChange={(e) => setEditListDescription(e.target.value)}
                                            placeholder={t('modals.create_list.desc_placeholder')}
                                            className="w-full px-4 py-2 pr-10 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100 min-h-[80px]"
                                        />
                                        <div className="absolute bottom-2 right-2">
                                            <EmojiPicker onEmojiClick={handleEmojiSelect} />
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button variant="primary" size="sm" onClick={handleUpdateList}>
                                            {t('modals.common.save')}
                                        </Button>
                                        <Button variant="secondary" size="sm" onClick={cancelEditList}>
                                            {t('modals.common.cancel')}
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="flex items-start gap-2 group min-w-0">
                                        <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-50 break-words min-w-0 leading-tight">{list.title}</h1>
                                        {isEditor && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={startEditList}
                                                className="text-neutral-500 dark:text-neutral-400 hover:text-primary-600 dark:text-primary-400 flex-shrink-0 mt-1"
                                                title={t('list_detail.edit')}
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                                </svg>
                                            </Button>
                                        )}
                                    </div>
                                    {list.description && (
                                        <p className="text-neutral-600 dark:text-neutral-400 mt-3 whitespace-pre-wrap break-words overflow-hidden text-sm sm:text-base leading-relaxed">{list.description}</p>
                                    )}
                                    <div className="flex gap-4 mt-3 text-sm text-neutral-500 dark:text-neutral-400">
                                        <span className="flex items-center gap-1">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                            </svg>
                                            <span className="capitalize">{t(`modals.common.${list.visibility}`)}</span>
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                            </svg>
                                            {items.length} {t('list_detail.items_count')}
                                        </span>
                                    </div>
                                </>
                            )}
                        </div>
                        {isOwner && (
                            <div className="flex gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                                {/* Share button - icon only on mobile, text on desktop */}
                                <Button
                                    variant="outline"
                                    onClick={() => setShowShareModal(true)}
                                    className="sm:flex-row"
                                    icon={
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                                        </svg>
                                    }
                                >
                                    <span className="hidden sm:inline">{t('list_detail.share')}</span>
                                </Button>
                                {/* Delete button - icon only on mobile, text on desktop */}
                                <Button
                                    variant="danger"
                                    onClick={confirmDeleteList}
                                    className="sm:flex-row"
                                    icon={
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    }
                                >
                                    <span className="hidden sm:inline whitespace-nowrap">{t('list_detail.delete')}</span>
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24">
                {error && <Alert variant="error" className="mb-4">{error}</Alert>}

                {/* Floating Add Item Button (Editor Only) - Always visible at bottom */}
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

                {/* Items List */}
                <div className="space-y-3">
                    {items.length === 0 ? (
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
                            onDragEnd={handleDragEnd}
                        >
                            <SortableContext
                                items={items.map(item => item.id)}
                                strategy={verticalListSortingStrategy}
                            >
                                {[...items].sort((a, b) => {
                                    // Sort completed items to the bottom
                                    if (a.is_completed && !b.is_completed) return 1;
                                    if (!a.is_completed && b.is_completed) return -1;
                                    return 0; // Preserve original order within each group
                                }).map((item) => (
                                    <SortableItem
                                        key={item.id}
                                        id={item.id}
                                        isEditor={isEditor}
                                        isSelected={selectedItemId === item.id}
                                        onSelect={setSelectedItemId}
                                    >
                                        <div
                                            className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-4 hover:shadow-lg transition relative hover:z-10 focus-within:z-10"
                                        >
                                            {editingItem === item.id ? (
                                                /* Edit Mode */
                                                <div className="space-y-2">
                                                    <div className="relative">
                                                        <input
                                                            type="text"
                                                            value={editContent}
                                                            onChange={(e) => setEditContent(e.target.value)}
                                                            className="w-full px-4 py-2 pr-10 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100"
                                                            placeholder={t('modals.add_item.content_placeholder')}
                                                            autoFocus
                                                        />
                                                        <div className="absolute top-1/2 -translate-y-1/2 right-2">
                                                            <EmojiPicker onEmojiClick={(emoji) => setEditContent(prev => prev + emoji)} />
                                                        </div>
                                                    </div>
                                                    <input
                                                        type="url"
                                                        value={editLink}
                                                        onChange={(e) => setEditLink(e.target.value)}
                                                        className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100"
                                                        placeholder={t('modals.add_item.link_placeholder')}
                                                    />
                                                    <div className="flex gap-2">
                                                        <Button variant="success" onClick={() => handleEditItem(item.id)}>
                                                            {t('modals.common.save')}
                                                        </Button>
                                                        <Button variant="secondary" onClick={cancelEdit}>
                                                            {t('modals.common.cancel')}
                                                        </Button>
                                                    </div>
                                                </div>
                                            ) : (
                                                /* View Mode */
                                                <div className="relative">
                                                    <div className="flex items-center gap-3 relative">
                                                        {/* Checkbox */}
                                                        <button
                                                            data-checkbox
                                                            onClick={() => handleToggleComplete(item)}
                                                            className="flex-shrink-0"
                                                            disabled={!isEditor}
                                                        >
                                                            {item.is_completed ? (
                                                                <svg className="w-6 h-6 text-success-600 dark:text-success-400" fill="currentColor" viewBox="0 0 20 20">
                                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                                </svg>
                                                            ) : (
                                                                <svg className="w-6 h-6 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <circle cx="12" cy="12" r="10" strokeWidth={2} />
                                                                </svg>
                                                            )}
                                                        </button>

                                                        {/* Content */}
                                                        <div className="flex-1 min-w-0">
                                                            <span className={`block break-words overflow-hidden ${item.is_completed ? 'line-through text-neutral-500 dark:text-neutral-400' : 'text-neutral-900 dark:text-neutral-50'}`}>
                                                                {item.content}
                                                            </span>
                                                            {item.link && (
                                                                <a
                                                                    href={item.link}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 hover:underline flex items-center gap-1 mt-1"
                                                                >
                                                                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                                                    </svg>
                                                                    <span className="truncate block min-w-0">{item.link}</span>
                                                                </a>
                                                            )}
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="flex flex-col sm:flex-row gap-2 items-end sm:items-center">
                                                            <div className="flex items-center">
                                                                {/* Edit/Delete Actions (Owner/Editor only) */}
                                                                {isEditor && (
                                                                    <div className="flex">
                                                                        <button
                                                                            data-action-button
                                                                            onClick={(e) => { e.stopPropagation(); startEdit(item); }}
                                                                            className="p-2 text-primary-600 dark:text-primary-400 rounded transition"
                                                                            title={t('list_detail.edit')}
                                                                        >
                                                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                                            </svg>
                                                                        </button>
                                                                        <button
                                                                            data-action-button
                                                                            onClick={(e) => { e.stopPropagation(); confirmDeleteItem(item.id); }}
                                                                            className="p-2 text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-900/30 rounded transition"
                                                                            title={t('list_detail.delete')}
                                                                        >
                                                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                                            </svg>
                                                                        </button>
                                                                    </div>
                                                                )}

                                                                {/* Reservation Badge (Inline with actions) */}
                                                                {item.taken_by && (isOwner || item.taken_by.id !== user?.id) && (
                                                                    <ReservationBadge user={item.taken_by} isOwner={isOwner} />
                                                                )}
                                                            </div>

                                                            {/* Take/Untake Actions (Separate for positioning) */}
                                                            {!isOwner && !item.is_completed && (
                                                                item.taken_by ? (
                                                                    item.taken_by.id === user?.id && (
                                                                        <Button
                                                                            data-action-button
                                                                            variant="secondary"
                                                                            size="sm"
                                                                            onClick={(e) => { e.stopPropagation(); handleUntakeItem(item.id); }}
                                                                            title={t('list_detail.release_item')}
                                                                        >
                                                                            {t('list_detail.untake')}
                                                                        </Button>
                                                                    )
                                                                ) : (
                                                                    <Button
                                                                        data-action-button
                                                                        variant="primary"
                                                                        size="sm"
                                                                        onClick={(e) => { e.stopPropagation(); handleTakeItem(item.id); }}
                                                                    >
                                                                        {t('list_detail.take')}
                                                                    </Button>
                                                                )
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </SortableItem>
                                ))}
                            </SortableContext>
                        </DndContext>
                    )}
                </div>

                {!isOwner && items.length > 0 && (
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

            {/* Add Item Modal */}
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

            {/* Share List Modal */}

            {list && (
                <ShareListModal
                    isOpen={showShareModal}
                    onClose={() => setShowShareModal(false)}
                    list={list}
                    onUpdate={(updatedList) => setList(updatedList)}
                />
            )}

            {/* Confirmation Modal */}
            <ConfirmationModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                message={confirmModal.message}
                loading={confirmModal.loading}
            />

            {/* Auth Modal for Guests */}
            <AuthModal
                isOpen={showAuthModal}
                onClose={() => setShowAuthModal(false)}
            />
        </div>
    );
};

export default ListDetail;
