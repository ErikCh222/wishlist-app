/**
 * Google OAuth 2.0 Authorization Code flow helpers with PKCE (RFC 7636)
 * and an anti-CSRF `state` parameter.
 *
 * The `state` and `code_verifier` are kept in sessionStorage (scoped to the
 * current tab) and are single-use: they are removed as soon as the callback
 * page consumes them.
 */
import { safeSessionStorage } from './storage.js';

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const OAUTH_STORAGE_KEY = 'efli.oauth.google';
const OAUTH_MAX_AGE_MS = 10 * 60 * 1000;

export const getGoogleRedirectUri = () => `${window.location.origin}/auth/google/callback`;

export const base64UrlEncode = (bytes) => {
    let binary = '';
    bytes.forEach((byte) => {
        binary += String.fromCharCode(byte);
    });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** Cryptographically random URL-safe string (43 chars for the default 32 bytes). */
export const generateRandomString = (byteLength = 32) => {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return base64UrlEncode(bytes);
};

/** S256 code challenge: BASE64URL(SHA256(ASCII(code_verifier))). */
export const createCodeChallenge = async (codeVerifier) => {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(codeVerifier));
    return base64UrlEncode(new Uint8Array(digest));
};

/** Only allow same-origin relative paths as post-login destinations (prevents open redirects). */
export const sanitizeReturnTo = (path) => {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || path.startsWith('/\\')) {
        return null;
    }
    if (path === '/' || path.startsWith('/auth/')) return null;
    return path;
};

/**
 * Generate state + PKCE verifier, persist them for the callback, and return
 * the Google authorization URL to redirect the browser to.
 */
export const buildGoogleAuthUrl = async ({ clientId, redirectUri = getGoogleRedirectUri(), returnTo = null }) => {
    const state = generateRandomString(32);
    const codeVerifier = generateRandomString(64);
    const codeChallenge = await createCodeChallenge(codeVerifier);

    const persisted = safeSessionStorage.set(
        OAUTH_STORAGE_KEY,
        JSON.stringify({ state, codeVerifier, returnTo: sanitizeReturnTo(returnTo), createdAt: Date.now() }),
    );
    if (!persisted) {
        throw new Error('Session storage is unavailable; cannot start a secure OAuth flow.');
    }

    const url = new URL(GOOGLE_AUTH_ENDPOINT);
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('access_type', 'online');
    url.searchParams.set('prompt', 'select_account');
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', codeChallenge);
    url.searchParams.set('code_challenge_method', 'S256');
    return url.toString();
};

/**
 * Read and immediately clear the stored OAuth transaction. Returns
 * `{ codeVerifier, returnTo }` only when `returnedState` matches the stored
 * state and the transaction has not expired; otherwise returns `null`.
 */
export const consumeGoogleOAuthState = (returnedState) => {
    const raw = safeSessionStorage.get(OAUTH_STORAGE_KEY);
    safeSessionStorage.remove(OAUTH_STORAGE_KEY);
    if (!raw || typeof returnedState !== 'string' || !returnedState) return null;

    let stored;
    try {
        stored = JSON.parse(raw);
    } catch {
        return null;
    }

    if (!stored || typeof stored.state !== 'string' || typeof stored.codeVerifier !== 'string') return null;
    if (stored.state !== returnedState) return null;
    if (typeof stored.createdAt !== 'number' || Date.now() - stored.createdAt > OAUTH_MAX_AGE_MS) return null;

    return { codeVerifier: stored.codeVerifier, returnTo: sanitizeReturnTo(stored.returnTo) };
};
