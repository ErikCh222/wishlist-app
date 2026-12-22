const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Validate and normalize an external URL.
 *
 * Returns a normalized absolute `http://` or `https://` URL string, or `null`
 * if the input is empty, relative, malformed, or uses a disallowed scheme
 * (`javascript:`, `data:`, `vbscript:`, `ftp:`, etc.).
 */
export const getSafeExternalUrl = (rawUrl) => {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;

    try {
        const parsed = new URL(trimmed);
        if (!ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol)) {
            return null;
        }
        return parsed.href;
    } catch {
        return null;
    }
};

/**
 * Returns `true` when an optional link field is either blank or a valid
 * `http://` / `https://` URL.
 */
export const isValidHttpUrl = (rawUrl) => {
    if (rawUrl === null || rawUrl === undefined) return true;
    if (typeof rawUrl !== 'string') return false;
    if (!rawUrl.trim()) return true;
    return getSafeExternalUrl(rawUrl) !== null;
};
