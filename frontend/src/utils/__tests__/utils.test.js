import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { getErrorMessage } from '../errorUtils.js';
import { DEFAULT_MCP_URL, deriveMcpUrl } from '../mcpUtils.js';
import {
    base64UrlEncode,
    buildGoogleAuthUrl,
    consumeGoogleOAuthState,
    createCodeChallenge,
    generateRandomString,
    sanitizeReturnTo,
} from '../oauth.js';
import {
    clearAuthToken,
    getAuthToken,
    getListShareToken,
    isValidShareToken,
    isValidToken,
    setAuthToken,
    setListShareToken,
} from '../storage.js';
import { getSafeExternalUrl, isValidHttpUrl } from '../urlUtils.js';

const createMemoryStorage = () => {
    const store = new Map();
    return {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => {
            store.set(key, String(value));
        },
        removeItem: (key) => {
            store.delete(key);
        },
        clear: () => store.clear(),
    };
};

const installMockWindow = () => {
    globalThis.window = {
        location: { origin: 'https://www.efli.sk' },
        localStorage: createMemoryStorage(),
        sessionStorage: createMemoryStorage(),
    };
};

const mockT = (key) => `i18n:${key}`;

describe('urlUtils', () => {
    it('accepts http and https URLs and rejects unsafe or non-web schemes', () => {
        assert.equal(getSafeExternalUrl('https://example.com/item?id=1'), 'https://example.com/item?id=1');
        assert.equal(getSafeExternalUrl('  http://shop.example.sk/gift  '), 'http://shop.example.sk/gift');

        assert.equal(getSafeExternalUrl('javascript:alert(1)'), null);
        assert.equal(getSafeExternalUrl('JAVASCRIPT:alert(1)'), null);
        assert.equal(getSafeExternalUrl('data:text/html,<script>alert(1)</script>'), null);
        assert.equal(getSafeExternalUrl('vbscript:msgbox(1)'), null);
        assert.equal(getSafeExternalUrl('ftp://files.example.com/archive.zip'), null);
        assert.equal(getSafeExternalUrl('/relative/path'), null);
        assert.equal(getSafeExternalUrl(''), null);
        assert.equal(getSafeExternalUrl(null), null);
    });

    it('treats blank optional links as valid while rejecting malformed or unsafe schemes', () => {
        assert.equal(isValidHttpUrl(''), true);
        assert.equal(isValidHttpUrl('   '), true);
        assert.equal(isValidHttpUrl(null), true);
        assert.equal(isValidHttpUrl('https://efli.sk'), true);
        assert.equal(isValidHttpUrl('javascript:void(0)'), false);
        assert.equal(isValidHttpUrl('not-a-url'), false);
    });
});

describe('errorUtils', () => {
    it('parses DRF detail, non_field_errors, error, field arrays, and non-string payloads safely', () => {
        assert.equal(getErrorMessage(null, mockT), 'i18n:modals.auth.errors.generic');
        assert.equal(getErrorMessage({ count: 42, nested: { ok: false } }, mockT), 'i18n:modals.auth.errors.generic');
        assert.equal(
            getErrorMessage({ non_field_errors: ['Unable to log in with provided credentials.'] }, mockT),
            'i18n:modals.auth.errors.login_failed',
        );
        assert.equal(
            getErrorMessage({ detail: 'Too many requests.' }, mockT),
            'Too many requests.',
        );
        assert.equal(
            getErrorMessage({ error: 'Incorrect old password' }, mockT),
            'Incorrect old password',
        );
        assert.equal(
            getErrorMessage({ email: ['A user is already registered with this e-mail address.'] }, mockT),
            'i18n:modals.auth.errors.email_in_use',
        );
        assert.equal(
            getErrorMessage({ new_password: ['This password is too short.'] }, mockT),
            'i18n:modals.auth.errors.password_too_short',
        );
    });
});

describe('storage helpers', () => {
    beforeEach(() => {
        installMockWindow();
    });

    it('rejects undefined/nullish auth tokens and stores valid tokens safely', () => {
        assert.equal(isValidToken(undefined), false);
        assert.equal(isValidToken('undefined'), false);
        assert.equal(isValidToken('null'), false);
        assert.equal(isValidToken('   '), false);
        assert.equal(isValidToken('abc123token'), true);

        assert.equal(setAuthToken('undefined'), false);
        assert.equal(getAuthToken(), null);

        assert.equal(setAuthToken('  real-drf-token-99  '), true);
        assert.equal(getAuthToken(), 'real-drf-token-99');

        clearAuthToken();
        assert.equal(getAuthToken(), null);
    });

    it('validates UUID share tokens per list in sessionStorage', () => {
        const validUuid = '550e8400-e29b-41d4-a716-446655440000';
        assert.equal(isValidShareToken('not-a-uuid'), false);
        assert.equal(isValidShareToken(validUuid), true);

        assert.equal(setListShareToken(12, 'not-a-uuid'), false);
        assert.equal(getListShareToken(12), null);

        assert.equal(setListShareToken(12, validUuid), true);
        assert.equal(getListShareToken(12), validUuid);
    });
});

describe('OAuth2 state + PKCE helpers', () => {
    beforeEach(() => {
        installMockWindow();
    });

    it('computes RFC 7636 S256 code_challenge accurately', async () => {
        // RFC 7636 Appendix B test vector
        const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
        const expectedChallenge = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
        assert.equal(await createCodeChallenge(verifier), expectedChallenge);
        assert.equal(generateRandomString(32).length, 43);
        assert.equal(base64UrlEncode(new Uint8Array([251, 255, 254])), '-__-');
    });

    it('enforces single-use state matching and blocks CSRF mismatches & open redirects', async () => {
        const authUrl = new URL(
            await buildGoogleAuthUrl({
                clientId: 'test-client.apps.googleusercontent.com',
                returnTo: '/list/42',
            }),
        );
        const state = authUrl.searchParams.get('state');
        assert.ok(state && state.length >= 43);
        assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
        assert.ok(authUrl.searchParams.get('code_challenge'));

        // Mismatched state is rejected and wipes the pending transaction
        assert.equal(consumeGoogleOAuthState('attacker-forged-state'), null);
        // Replay with the original state afterward also fails (single-use)
        assert.equal(consumeGoogleOAuthState(state), null);

        // Matching state succeeds once and returns codeVerifier + sanitized returnTo
        const secondUrl = new URL(
            await buildGoogleAuthUrl({
                clientId: 'test-client.apps.googleusercontent.com',
                returnTo: '/list/42',
            }),
        );
        const validState = secondUrl.searchParams.get('state');
        const consumed = consumeGoogleOAuthState(validState);
        assert.ok(consumed?.codeVerifier);
        assert.equal(consumed.returnTo, '/list/42');
        assert.equal(consumeGoogleOAuthState(validState), null);

        // Open-redirect attempts are stripped
        assert.equal(sanitizeReturnTo('//evil.example.com'), null);
        assert.equal(sanitizeReturnTo('https://evil.example.com'), null);
        assert.equal(sanitizeReturnTo('/\\evil.example.com'), null);
        assert.equal(sanitizeReturnTo('/auth/google/callback'), null);
        assert.equal(sanitizeReturnTo('/dashboard'), '/dashboard');
    });
});

const collectLeafKeys = (obj, prefix = '') => {
    const keys = [];
    for (const [key, value] of Object.entries(obj)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            keys.push(...collectLeafKeys(value, path));
        } else {
            keys.push(path);
        }
    }
    return keys.sort();
};

describe('mcpUtils', () => {
    it('derives the MCP endpoint URL from VITE_API_URL origin and falls back safely', () => {
        assert.equal(deriveMcpUrl('https://api.efli.sk/api'), 'https://api.efli.sk/mcp');
        assert.equal(deriveMcpUrl('http://localhost:8000/api/'), 'http://localhost:8000/mcp');
        assert.equal(deriveMcpUrl('https://staging.efli.sk:8443/api/v1'), 'https://staging.efli.sk:8443/mcp');
        assert.equal(deriveMcpUrl(''), DEFAULT_MCP_URL);
        assert.equal(deriveMcpUrl(undefined), DEFAULT_MCP_URL);
        assert.equal(deriveMcpUrl('not-a-url'), DEFAULT_MCP_URL);
        assert.equal(deriveMcpUrl('javascript:alert(1)'), DEFAULT_MCP_URL);
    });
});

describe('locales parity', () => {
    it('keeps identical translation keys across en, sk, and cs', () => {
        const loadLocale = (lang) =>
            JSON.parse(readFileSync(new URL(`../../locales/${lang}.json`, import.meta.url), 'utf8'));

        const enKeys = collectLeafKeys(loadLocale('en'));
        const skKeys = collectLeafKeys(loadLocale('sk'));
        const csKeys = collectLeafKeys(loadLocale('cs'));

        assert.deepEqual(skKeys, enKeys);
        assert.deepEqual(csKeys, enKeys);
    });
});
