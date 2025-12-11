export const getErrorMessage = (errorData, t) => {
    if (!errorData) return t('modals.auth.errors.generic');

    // Handle string error
    if (typeof errorData === 'string') {
        return errorData;
    }

    // Handle object error (DRF format)
    if (typeof errorData === 'object') {
        // Check email errors
        if (errorData.email) {
            const emailErr = Array.isArray(errorData.email) ? errorData.email[0] : errorData.email;
            if (emailErr.toLowerCase().includes('required')) return t('modals.auth.errors.email_required');
            if (emailErr.toLowerCase().includes('valid')) return t('modals.auth.errors.email_invalid');
            if (emailErr.toLowerCase().includes('exist') || emailErr.toLowerCase().includes('use')) return t('modals.auth.errors.email_in_use');
            return emailErr;
        }

        // Check password errors
        if (errorData.password) {
            const passErr = Array.isArray(errorData.password) ? errorData.password[0] : errorData.password;
            return getPasswordError(passErr);
        }

        if (errorData.password1) {
            const passErr = Array.isArray(errorData.password1) ? errorData.password1[0] : errorData.password1;
            return getPasswordError(passErr);
        }

        if (errorData.password2) {
            const passErr = Array.isArray(errorData.password2) ? errorData.password2[0] : errorData.password2;
            return getPasswordError(passErr);
        }

        return t('modals.auth.errors.generic');
    }

    return t('modals.auth.errors.generic');

    function getPasswordError(passErr) {
        if (passErr.toLowerCase().includes('required')) return t('modals.auth.errors.password_required');
        if (passErr.toLowerCase().includes('short')) return t('modals.auth.errors.password_too_short');
        if (passErr.toLowerCase().includes('common')) return t('modals.auth.errors.password_too_common');
        if (passErr.toLowerCase().includes('similar')) return t('modals.auth.errors.password_too_similar');
        if (passErr.toLowerCase().includes('numeric')) return t('modals.auth.errors.password_entirely_numeric');
        return passErr;
    }
};
