const extractFirstString = (value) => {
    if (typeof value === 'string') {
        const trimmed = value.trim();
        return trimmed || null;
    }
    if (Array.isArray(value)) {
        for (const entry of value) {
            const found = extractFirstString(entry);
            if (found) return found;
        }
        return null;
    }
    if (value && typeof value === 'object') {
        for (const nested of Object.values(value)) {
            const found = extractFirstString(nested);
            if (found) return found;
        }
    }
    return null;
};

const translateEmailError = (message, t) => {
    const lower = message.toLowerCase();
    if (lower.includes('required')) return t('modals.auth.errors.email_required');
    if (lower.includes('valid')) return t('modals.auth.errors.email_invalid');
    if (lower.includes('exist') || lower.includes('use') || lower.includes('already')) {
        return t('modals.auth.errors.email_in_use');
    }
    return message;
};

const translatePasswordError = (message, t) => {
    const lower = message.toLowerCase();
    if (lower.includes('required')) return t('modals.auth.errors.password_required');
    if (lower.includes('short')) return t('modals.auth.errors.password_too_short');
    if (lower.includes('common')) return t('modals.auth.errors.password_too_common');
    if (lower.includes('similar')) return t('modals.auth.errors.password_too_similar');
    if (lower.includes('numeric')) return t('modals.auth.errors.password_entirely_numeric');
    return message;
};

const translateGeneralError = (message, t) => {
    const lower = message.toLowerCase();
    if (
        lower.includes('unable to log in') ||
        lower.includes('invalid credentials') ||
        lower.includes('invalid email or password')
    ) {
        return t('modals.auth.errors.login_failed');
    }
    if (lower === 'login failed' || lower === 'registration failed') {
        return lower === 'login failed'
            ? t('modals.auth.errors.login_failed')
            : t('modals.auth.signup_failed');
    }
    return message;
};

const isHtmlErrorResponse = (value) =>
    /^\s*<!doctype\s+html/i.test(value) ||
    /^\s*<html[\s>]/i.test(value) ||
    /<body[\s>]/i.test(value);

export const getErrorMessage = (errorData, t, fallbackKey = 'modals.auth.errors.generic') => {
    const fallback = typeof t === 'function' ? t(fallbackKey) : 'An error occurred';
    if (!errorData) return fallback;

    if (typeof errorData === 'string') {
        const trimmed = errorData.trim();
        if (!trimmed || isHtmlErrorResponse(trimmed)) return fallback;
        return translateGeneralError(trimmed, t);
    }

    if (Array.isArray(errorData)) {
        const first = extractFirstString(errorData);
        return first ? translateGeneralError(first, t) : fallback;
    }

    if (typeof errorData === 'object') {
        const emailMsg = extractFirstString(errorData.email);
        if (emailMsg) return translateEmailError(emailMsg, t);

        for (const key of ['password', 'password1', 'password2', 'new_password', 'old_password']) {
            const passMsg = extractFirstString(errorData[key]);
            if (passMsg) return translatePasswordError(passMsg, t);
        }

        for (const key of ['non_field_errors', 'detail', 'error', 'message']) {
            const generalMsg = extractFirstString(errorData[key]);
            if (generalMsg) return translateGeneralError(generalMsg, t);
        }

        const anyFieldMsg = extractFirstString(errorData);
        if (anyFieldMsg) return translateGeneralError(anyFieldMsg, t);
    }

    return fallback;
};
