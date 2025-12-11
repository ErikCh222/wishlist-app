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
        ? "text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/30"
        : "text-neutral-500 dark:text-neutral-400 italic bg-neutral-100 dark:bg-neutral-700";

    return (
        <span
            className={`${baseClasses} ${colorClasses}`}
            title={`${t('list_detail.taken_by')} ${fullName}`}
            onClick={() => setShowTooltip(!showTooltip)}
            onMouseLeave={() => setShowTooltip(false)}
        >
            {/* Desktop: "Taken by Full Name" */}
            <span className="hidden sm:inline whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px] md:max-w-none">
                {t('list_detail.taken_by')} {fullName}
            </span>

            {/* Mobile: Initials only */}
            <span className="sm:hidden font-bold">
                {initials}
            </span>

            {/* Custom Tooltip/Popup for Mobile (and Desktop click) */}
            {showTooltip && (
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-neutral-800 text-white text-xs rounded shadow-lg whitespace-nowrap z-50">
                    {t('list_detail.taken_by')} {fullName}
                    {/* Arrow */}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-neutral-800"></div>
                </div>
            )}
        </span>
    );
};

export default ReservationBadge;
