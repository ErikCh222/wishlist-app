import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

const ReservationBadge = ({ user, isOwner }) => {
    const { t } = useTranslation();
    const [showTooltip, setShowTooltip] = useState(false);

    const firstName = user?.first_name?.trim() || '';
    const lastName = user?.last_name?.trim() || '';
    const fullName = [firstName, lastName].filter(Boolean).join(' ');

    const initials = firstName && lastName
        ? `${firstName[0]}${lastName[0]}`.toUpperCase()
        : firstName
            ? firstName.slice(0, 2).toUpperCase()
            : '✓';

    const labelText = fullName
        ? `${t('list_detail.taken_by')} ${fullName}`
        : t('list_detail.taken_by');

    const baseClasses = 'relative text-sm px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer max-w-full align-middle select-none focus:outline-none focus:ring-2 focus:ring-primary-500';
    const colorClasses = isOwner
        ? 'text-primary-600 dark:text-primary-400'
        : 'text-neutral-500 dark:text-neutral-400 italic bg-neutral-100 dark:bg-neutral-700';

    const handleKeyDown = (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            setShowTooltip((prev) => !prev);
        } else if (event.key === 'Escape') {
            setShowTooltip(false);
        }
    };

    return (
        <span
            data-reservation-badge
            role="button"
            tabIndex={0}
            aria-label={labelText}
            aria-expanded={showTooltip}
            className={`${baseClasses} ${colorClasses} z-40`}
            onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowTooltip((prev) => !prev);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setShowTooltip(true)}
            onBlur={() => setShowTooltip(false)}
            onMouseLeave={() => setShowTooltip(false)}
        >
            <span className="hidden sm:inline whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px] md:max-w-none bg-primary-200 dark:bg-primary-800 rounded-xl px-2 py-0">
                {labelText}
            </span>

            <span className="sm:hidden font-bold w-5 h-5 flex items-center justify-center bg-primary-200 dark:bg-primary-800 text-[10px] rounded-full shrink-0">
                {initials}
            </span>

            {showTooltip && (
                <div
                    role="tooltip"
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-neutral-900 text-neutral-50 text-xs rounded-lg shadow-xl whitespace-normal break-words z-[100] min-w-[60px] max-w-[200px] text-center"
                >
                    {labelText}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-900"></div>
                </div>
            )}
        </span>
    );
};

export default ReservationBadge;
