import React, { useState, useRef, useEffect } from 'react';
import EmojiPickerReact from 'emoji-picker-react';

const EmojiPicker = ({ onEmojiClick }) => {
    const [isOpen, setIsOpen] = useState(false);
    const pickerRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleEmojiClick = (emojiData) => {
        onEmojiClick(emojiData.emoji);
        setIsOpen(false);
    };

    return (
        <div className="relative inline-block" ref={pickerRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-primary-500 dark:hover:text-primary-400 transition-colors rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-700"
                title="Add Emoji"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
            </button>

            {isOpen && (
                <div className="absolute z-50 mt-2 shadow-xl rounded-lg">
                    <EmojiPickerReact
                        onEmojiClick={handleEmojiClick}
                        width={300}
                        height={400}
                        searchDisabled={false}
                        skinTonesDisabled={true}
                    />
                </div>
            )}
        </div>
    );
};

export default EmojiPicker;
