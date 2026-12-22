import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import EmojiPickerReact, { Theme } from 'emoji-picker-react';

const EmojiPicker = ({ onEmojiClick }) => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const pickerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const handleEmojiClick = (emojiData) => {
        onEmojiClick(emojiData.emoji);
        setIsOpen(false);
    };

    const pickerTheme =
        typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
            ? Theme.DARK
            : Theme.LIGHT;

    return (
        <div className="relative inline-block" ref={pickerRef}>
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-label={t('common.add_emoji')}
                aria-expanded={isOpen}
                className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-primary-500 dark:hover:text-primary-400 transition-colors rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700"
                title={t('common.add_emoji')}
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            </button>

            {isOpen && (
                <div className="absolute right-0 z-50 mt-2 shadow-xl rounded-xl max-w-[calc(100vw-2rem)] overflow-hidden">
                    <EmojiPickerReact
                        onEmojiClick={handleEmojiClick}
                        theme={pickerTheme}
                        width="min(300px, calc(100vw - 2.5rem))"
                        height={360}
                        searchDisabled={false}
                        skinTonesDisabled={true}
                    />
                </div>
            )}
        </div>
    );
};

export default EmojiPicker;
