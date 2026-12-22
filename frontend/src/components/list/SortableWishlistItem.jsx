import React from 'react';
import { useTranslation } from 'react-i18next';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import EmojiPicker from '../EmojiPicker';
import ReservationBadge from '../ReservationBadge';
import { Button } from '../ui';
import { getSafeExternalUrl } from '../../utils/urlUtils';

const SortableWishlistItem = ({
    item,
    user,
    isOwner,
    isEditor,
    isSelected,
    onSelect,
    isEditing,
    editContent,
    editLink,
    onEditContentChange,
    onEditLinkChange,
    onStartEdit,
    onCancelEdit,
    onSaveEdit,
    onToggleComplete,
    onConfirmDelete,
    onTakeItem,
    onUntakeItem,
}) => {
    const { t } = useTranslation();
    const isTempItem = String(item.id).startsWith('temp-');
    const canDrag = isEditor && !isTempItem && !isEditing;
    const safeLink = getSafeExternalUrl(item.link);

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: item.id, disabled: !canDrag });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    const handleCardClick = (e) => {
        if (isTempItem) return;
        if (e.target.closest('[data-drag-handle]')) return;
        if (e.target.closest('[data-checkbox]')) return;
        if (e.target.closest('[data-action-button]')) return;
        if (e.target.closest('button, input, textarea, a, [data-reservation-badge]')) return;

        onSelect(isSelected ? null : item.id);
    };

    const isTakenByMe = Boolean(user && item.taken_by?.id === user.id);
    const isReserved = Boolean(item.is_taken || item.taken_by);

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="flex gap-2 items-start min-w-0"
            onClick={handleCardClick}
        >
            {canDrag && isSelected && (
                <button
                    type="button"
                    data-drag-handle
                    {...attributes}
                    {...listeners}
                    className="flex-shrink-0 mt-4 p-1 cursor-grab active:cursor-grabbing text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 touch-none animate-fadeIn"
                    title={t('list_detail.reorder')}
                    aria-label={t('list_detail.reorder')}
                >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M7 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 2zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 7 14zm6-8a2 2 0 1 0-.001-4.001A2 2 0 0 0 13 6zm0 2a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 8zm0 6a2 2 0 1 0 .001 4.001A2 2 0 0 0 13 14z" />
                    </svg>
                </button>
            )}

            <div className="flex-1 min-w-0">
                <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-4 hover:shadow-lg transition relative hover:z-10 focus-within:z-10">
                    {isEditing ? (
                        <div className="space-y-2">
                            <div className="relative">
                                <input
                                    type="text"
                                    value={editContent}
                                    onChange={(e) => onEditContentChange(e.target.value)}
                                    className="w-full px-4 py-2 pr-10 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100"
                                    placeholder={t('modals.add_item.content_placeholder')}
                                    autoFocus
                                />
                                <div className="absolute top-1/2 -translate-y-1/2 right-2">
                                    <EmojiPicker onEmojiClick={(emoji) => onEditContentChange((prev) => prev + emoji)} />
                                </div>
                            </div>
                            <input
                                type="url"
                                value={editLink}
                                onChange={(e) => onEditLinkChange(e.target.value)}
                                className="w-full px-4 py-2 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100"
                                placeholder={t('modals.add_item.link_placeholder')}
                            />
                            <div className="flex gap-2">
                                <Button variant="success" size="sm" onClick={() => onSaveEdit(item.id)}>
                                    {t('modals.common.save')}
                                </Button>
                                <Button variant="secondary" size="sm" onClick={onCancelEdit}>
                                    {t('modals.common.cancel')}
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="relative">
                            <div className="flex items-center gap-3 relative">
                                <button
                                    type="button"
                                    data-checkbox
                                    onClick={() => onToggleComplete(item)}
                                    className="flex-shrink-0"
                                    disabled={!isEditor || isTempItem}
                                    aria-pressed={Boolean(item.is_completed)}
                                    aria-label={item.content}
                                >
                                    {item.is_completed ? (
                                        <svg className="w-6 h-6 text-success-600 dark:text-success-400" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                        </svg>
                                    ) : (
                                        <svg className="w-6 h-6 text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <circle cx="12" cy="12" r="10" strokeWidth={2} />
                                        </svg>
                                    )}
                                </button>

                                <div className="flex-1 min-w-0">
                                    <span className={`block break-words overflow-hidden ${item.is_completed ? 'line-through text-neutral-500 dark:text-neutral-400' : 'text-neutral-900 dark:text-neutral-50'}`}>
                                        {item.content}
                                    </span>
                                    {safeLink && (
                                        <a
                                            href={safeLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-sm text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 hover:underline flex items-center gap-1 mt-1"
                                        >
                                            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                            <span className="truncate block min-w-0">{safeLink}</span>
                                        </a>
                                    )}
                                </div>

                                <div className="flex flex-col sm:flex-row gap-2 items-end sm:items-center">
                                    <div className="flex items-center">
                                        {isEditor && (
                                            <div className="flex">
                                                <button
                                                    type="button"
                                                    data-action-button
                                                    disabled={isTempItem}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onStartEdit(item);
                                                    }}
                                                    className="p-2 text-primary-600 dark:text-primary-400 rounded transition disabled:opacity-40"
                                                    title={t('list_detail.edit')}
                                                    aria-label={t('list_detail.edit')}
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    data-action-button
                                                    disabled={isTempItem}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onConfirmDelete(item.id);
                                                    }}
                                                    className="p-2 text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-900/30 rounded transition disabled:opacity-40"
                                                    title={t('list_detail.delete')}
                                                    aria-label={t('list_detail.delete')}
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            </div>
                                        )}

                                        {isReserved && (isOwner || !isTakenByMe) && (
                                            <ReservationBadge user={item.taken_by} isOwner={isOwner} />
                                        )}
                                    </div>

                                    {!isOwner && !item.is_completed && !isTempItem && (
                                        isTakenByMe ? (
                                            <Button
                                                data-action-button
                                                variant="secondary"
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onUntakeItem(item.id);
                                                }}
                                                title={t('list_detail.release_item')}
                                            >
                                                {t('list_detail.untake')}
                                            </Button>
                                        ) : !isReserved ? (
                                            <Button
                                                data-action-button
                                                variant="primary"
                                                size="sm"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onTakeItem(item.id);
                                                }}
                                            >
                                                {t('list_detail.take')}
                                            </Button>
                                        ) : null
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SortableWishlistItem;
