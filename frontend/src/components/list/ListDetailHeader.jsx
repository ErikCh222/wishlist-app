import React from 'react';
import { useTranslation } from 'react-i18next';
import ProfileDropdown from '../ProfileDropdown';
import EmojiPicker from '../EmojiPicker';
import { Button, Input } from '../ui';

const ListDetailHeader = ({
    list,
    itemsCount,
    isAuthenticated,
    isOwner,
    isEditor,
    isEditingList,
    editListTitle,
    editListDescription,
    onEditTitleChange,
    onEditDescriptionChange,
    onStartEditList,
    onCancelEditList,
    onSaveList,
    onOpenShare,
    onConfirmDeleteList,
    onNavigateHome,
    onNavigateDashboard,
}) => {
    const { t } = useTranslation();

    return (
        <div className="bg-neutral-100 dark:bg-neutral-800 shadow-md">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={onNavigateHome}
                            className="cursor-pointer hover:opacity-80 transition"
                        >
                            <img
                                src="/efli_small_logo.png"
                                alt="efli"
                                className="h-8 w-8 object-contain"
                            />
                        </button>
                        <Button
                            variant="ghost"
                            onClick={onNavigateDashboard}
                            className="flex items-center gap-2 text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
                        >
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
                                        onChange={(e) => onEditTitleChange(e.target.value)}
                                        placeholder={t('modals.create_list.title_placeholder')}
                                        className="text-lg font-bold pr-10"
                                        containerClassName="mb-0"
                                    />
                                    <div className="absolute top-1/2 -translate-y-1/2 right-2">
                                        <EmojiPicker onEmojiClick={(emoji) => onEditTitleChange((prev) => prev + emoji)} />
                                    </div>
                                </div>
                                <div className="relative">
                                    <textarea
                                        value={editListDescription}
                                        onChange={(e) => onEditDescriptionChange(e.target.value)}
                                        placeholder={t('modals.create_list.desc_placeholder')}
                                        className="w-full px-4 py-2 pr-10 bg-neutral-50 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 transition text-neutral-900 dark:text-neutral-100 min-h-[80px]"
                                    />
                                    <div className="absolute bottom-2 right-2">
                                        <EmojiPicker onEmojiClick={(emoji) => onEditDescriptionChange((prev) => prev + emoji)} />
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <Button variant="primary" size="sm" onClick={onSaveList}>
                                        {t('modals.common.save')}
                                    </Button>
                                    <Button variant="secondary" size="sm" onClick={onCancelEditList}>
                                        {t('modals.common.cancel')}
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="flex items-start gap-2 group min-w-0">
                                    <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 dark:text-neutral-50 break-words min-w-0 leading-tight">
                                        {list.title}
                                    </h1>
                                    {isEditor && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={onStartEditList}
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
                                    <p className="text-neutral-600 dark:text-neutral-400 mt-3 whitespace-pre-wrap break-words overflow-hidden text-sm sm:text-base leading-relaxed">
                                        {list.description}
                                    </p>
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
                                        {itemsCount} {t('list_detail.items_count')}
                                    </span>
                                </div>
                            </>
                        )}
                    </div>

                    {isOwner && (
                        <div className="flex gap-2 flex-shrink-0 w-full sm:w-auto justify-end">
                            <Button
                                variant="outline"
                                onClick={onOpenShare}
                                className="sm:flex-row"
                                icon={
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                                    </svg>
                                }
                            >
                                <span className="hidden sm:inline">{t('list_detail.share')}</span>
                            </Button>
                            <Button
                                variant="danger"
                                onClick={onConfirmDeleteList}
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
    );
};

export default ListDetailHeader;
