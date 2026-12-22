/**
 * Defensive wrappers around Web Storage.
 *
 * Accessing `localStorage` / `sessionStorage` can throw (Safari private mode,
 * disabled cookies, sandboxed iframes, quota errors), so every access goes
 * through these helpers and degrades gracefully instead of crashing the app.
 */

const AUTH_TOKEN_KEY = 'authToken';
const LEGACY_USER_KEY = 'user';
const SHARE_TOKEN_PREFIX = 'efli.shareToken.';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const resolveStorage = (type) => {
    try {
        return typeof window !== 'undefined' ? window[type] ?? null : null;
    } catch {
        return null;
    }
};

const createSafeStorage = (type) => ({
    get(key) {
        try {
            return resolveStorage(type)?.getItem(key) ?? null;
        } catch {
            return null;
        }
    },
    set(key, value) {
        try {
            const storage = resolveStorage(type);
            if (!storage) return false;
            storage.setItem(key, value);
            return true;
        } catch {
            return false;
        }
    },
    remove(key) {
        try {
            resolveStorage(type)?.removeItem(key);
        } catch {
            // Storage unavailable: nothing to remove.
        }
    },
});

export const safeLocalStorage = createSafeStorage('localStorage');
export const safeSessionStorage = createSafeStorage('sessionStorage');

/** A token is only usable if it is a non-empty string that is not a stringified nullish value. */
export const isValidToken = (key) =>
    typeof key === 'string' && key.trim() !== '' && key !== 'undefined' && key !== 'null';

export const isValidShareToken = (token) =>
    typeof token === 'string' && UUID_PATTERN.test(token.trim());

export const getAuthToken = () => {
    const token = safeLocalStorage.get(AUTH_TOKEN_KEY);
    return isValidToken(token) ? token : null;
};

export const setAuthToken = (key) => {
    if (!isValidToken(key)) return false;
    return safeLocalStorage.set(AUTH_TOKEN_KEY, key.trim());
};

export const clearAuthToken = () => {
    safeLocalStorage.remove(AUTH_TOKEN_KEY);
    safeLocalStorage.remove(LEGACY_USER_KEY);
};

export const getListShareToken = (listId) => {
    if (listId === undefined || listId === null || listId === '') return null;
    const token = safeSessionStorage.get(`${SHARE_TOKEN_PREFIX}${listId}`);
    return isValidShareToken(token) ? token.trim() : null;
};

export const setListShareToken = (listId, token) => {
    if (listId === undefined || listId === null || listId === '' || !isValidShareToken(token)) {
        return false;
    }
    return safeSessionStorage.set(`${SHARE_TOKEN_PREFIX}${listId}`, token.trim());
};

export const clearListShareToken = (listId) => {
    if (listId === undefined || listId === null || listId === '') return;
    safeSessionStorage.remove(`${SHARE_TOKEN_PREFIX}${listId}`);
};
