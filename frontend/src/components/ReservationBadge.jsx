import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

const ReservationBadge = ({ user, isOwner }) => {
    const { t } = useTranslation();
    const [showTooltip, setShowTooltip] = useState(false);

    // Safety check
    if (!user) return null;

    const firstName = user.first_name || '';
    const lastName = user.last_name || '';
    const email = user.email || '';

    // Logic for display name
    const fullName = firstName && lastName
        ? `${firstName} ${lastName}`
        : email;

    // Logic for initials
    const initials = firstName && lastName
        ? `${firstName[0]}${lastName[0]}`.toUpperCase()
        : email.substring(0, 2).toUpperCase();

    // Base classes
    const baseClasses = "relative text-sm px-2 py-1 rounded inline-flex items-center gap-1 cursor-pointer max-w-full align-middle select-none";
    const colorClasses = isOwner
        ? "text-primary-600 dark:text-primary-400"
        : "text-neutral-500 dark:text-neutral-400 italic bg-neutral-100 dark:bg-neutral-700";

    return (
        <span
            data-reservation-badge
            className={`${baseClasses} ${colorClasses} z-40`}
            onClick={(e) => {
                e.preventDefault();
                setShowTooltip(!showTooltip);
            }}
            onMouseLeave={() => setShowTooltip(false)}
        >
            {/* Desktop: "Taken by Full Name" */}
            <span className="hidden sm:inline whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px] md:max-w-none  bg-primary-200 dark:bg-primary-800 rounded-xl px-2 py-0">
                {t('list_detail.taken_by')} {fullName}
            </span>

            {/* Mobile: Initials only */}
            <span className="sm:hidden font-bold w-5 h-5 flex items-center justify-center bg-primary-200 dark:bg-primary-800 text-[10px] font-bold rounded-full shrink-0">
                {initials}
            </span>

            {/* Custom Tooltip/Popup */}
            {showTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-neutral-900 text-neutral-50 text-xs rounded-lg shadow-xl whitespace-normal break-words z-[100] min-w-[60px] max-w-[200px] text-center">
                    {t('list_detail.taken_by')} {fullName}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-900"></div>
                </div>
            )}
        </span>
    );
};

export default ReservationBadge;
