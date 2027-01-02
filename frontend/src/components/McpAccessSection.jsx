import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mcpTokensAPI } from '../services/api';
import { getErrorMessage } from '../utils/errorUtils';
import { Alert, Button, Input } from './ui';
import ConfirmationModal from './ConfirmationModal';
import McpSetupGuideModal from './McpSetupGuideModal';

const MAX_ACTIVE_TOKENS = 5;

const TIER_BADGE_CLASSES = {
    read: 'bg-info-100 text-info-700 dark:bg-info-900/30 dark:text-info-300 border-info-300 dark:border-info-700',
    write: 'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300 border-primary-300 dark:border-primary-700',
    delete: 'bg-error-100 text-error-700 dark:bg-error-900/30 dark:text-error-300 border-error-300 dark:border-error-700',
};

const EXPIRY_OPTIONS = [
    { value: '30', days: 30, labelKey: 'profile.mcp.expiry_options.days_30' },
    { value: '90', days: 90, labelKey: 'profile.mcp.expiry_options.days_90' },
    { value: '365', days: 365, labelKey: 'profile.mcp.expiry_options.year_1' },
    { value: 'never', days: null, labelKey: 'profile.mcp.expiry_options.never' },
];

const formatDate = (value, fallback) => {
    if (!value) return fallback;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
};

const McpAccessSection = () => {
    const { t } = useTranslation();

    const [tokens, setTokens] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [name, setName] = useState('');
    const [tier, setTier] = useState('read');
    const [expiry, setExpiry] = useState('90');
    const [creating, setCreating] = useState(false);

    const [createdToken, setCreatedToken] = useState(null);
    const [copiedToken, setCopiedToken] = useState(false);

    const [pendingRevoke, setPendingRevoke] = useState(null);
    const [revoking, setRevoking] = useState(false);

    const [showGuideModal, setShowGuideModal] = useState(false);

    const copyTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError('');

        mcpTokensAPI
            .list({ signal: controller.signal })
            .then((data) => {
                if (controller.signal.aborted) return;
                const list = Array.isArray(data) ? data : (data?.results ?? []);
                setTokens(list);
            })
            .catch((err) => {
                if (controller.signal.aborted || err.name === 'CanceledError' || err.code === 'ERR_CANCELED') {
                    return;
                }
                setError(getErrorMessage(err.response?.data, t, 'profile.mcp.errors.load_failed'));
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => {
            controller.abort();
        };
    }, [t]);

    const limitReached = tokens.length >= MAX_ACTIVE_TOKENS;

    const handleCreate = async (e) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName || limitReached) return;

        setCreating(true);
        setError('');
        setCopiedToken(false);

        const selectedExpiry = EXPIRY_OPTIONS.find((opt) => opt.value === expiry);
        const payload = {
            name: trimmedName,
            tier,
            expiry_days: selectedExpiry ? selectedExpiry.days : 90,
        };

        try {
            const created = await mcpTokensAPI.create(payload);
            setCreatedToken(created);
            setTokens((prev) => [created, ...prev]);
            setName('');
            setTier('read');
            setExpiry('90');
        } catch (err) {
            setError(getErrorMessage(err.response?.data, t, 'profile.mcp.errors.create_failed'));
        } finally {
            setCreating(false);
        }
    };

    const handleCopyNewToken = async () => {
        if (!createdToken?.token) return;
        setError('');
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard API unavailable');
            }
            await navigator.clipboard.writeText(createdToken.token);
            setCopiedToken(true);
            if (copyTimerRef.current) {
                window.clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = window.setTimeout(() => setCopiedToken(false), 2500);
        } catch {
            setError(t('profile.mcp.copy_failed'));
        }
    };

    const handleConfirmRevoke = async () => {
        if (!pendingRevoke) return;
        setRevoking(true);
        setError('');

        try {
            await mcpTokensAPI.revoke(pendingRevoke.id);
            setTokens((prev) => prev.filter((item) => item.id !== pendingRevoke.id));
            if (createdToken?.id === pendingRevoke.id) {
                setCreatedToken(null);
            }
            setPendingRevoke(null);
        } catch (err) {
            setError(getErrorMessage(err.response?.data, t, 'profile.mcp.errors.revoke_failed'));
        } finally {
            setRevoking(false);
        }
    };

    return (
        <>
            <div className="bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-md p-6 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-50">
                                {t('profile.mcp.title')}
                            </h2>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200">
                                {t('profile.mcp.counter', { count: tokens.length, max: MAX_ACTIVE_TOKENS })}
                            </span>
                        </div>
                        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                            {t('profile.mcp.description')}
                        </p>
                    </div>

                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowGuideModal(true)}
                        className="shrink-0 self-start sm:self-center"
                        icon={(
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        )}
                    >
                        {t('profile.mcp.setup_guide_button')}
                    </Button>
                </div>

                {error && (
                    <Alert variant="error" className="mb-4" onClose={() => setError('')}>
                        {error}
                    </Alert>
                )}

                {/* Copy-once newly created token alert box */}
                {createdToken?.token && (
                    <div
                        role="status"
                        className="mb-5 p-4 rounded-xl bg-success-50 dark:bg-success-900/20 border border-success-400 dark:border-success-600 space-y-3"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-success-800 dark:text-success-300">
                                    {t('profile.mcp.created_title')}
                                </h3>
                                <p className="text-xs text-success-700 dark:text-success-400 mt-0.5">
                                    {t('profile.mcp.created_warning')}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCreatedToken(null)}
                                aria-label={t('common.close')}
                                className="text-success-700 dark:text-success-300 hover:opacity-75 p-0.5 rounded"
                            >
                                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                </svg>
                            </button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                readOnly
                                aria-label={t('profile.mcp.created_title')}
                                value={createdToken.token}
                                onFocus={(e) => e.target.select()}
                                className="flex-1 min-w-0 px-3 py-2 rounded-xl font-mono text-xs sm:text-sm bg-white dark:bg-neutral-900 border border-success-300 dark:border-success-700 text-neutral-900 dark:text-neutral-100"
                            />
                            <div className="flex gap-2 shrink-0">
                                <Button variant="success" size="sm" onClick={handleCopyNewToken}>
                                    {copiedToken ? t('profile.mcp.copied') : t('profile.mcp.copy')}
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setShowGuideModal(true)}>
                                    {t('profile.mcp.open_guide_with_token')}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Create PAT Form */}
                <form
                    onSubmit={handleCreate}
                    className="p-4 rounded-xl bg-neutral-200/50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-700 mb-5 space-y-3"
                >
                    <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">
                        {t('profile.mcp.create_title')}
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <Input
                            label={t('profile.mcp.name_label')}
                            type="text"
                            maxLength={100}
                            placeholder={t('profile.mcp.name_placeholder')}
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            disabled={creating || limitReached}
                            containerClassName="mb-0"
                            required
                        />

                        <div>
                            <label
                                htmlFor="mcp-token-tier"
                                className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                            >
                                {t('profile.mcp.tier_label')}
                            </label>
                            <select
                                id="mcp-token-tier"
                                value={tier}
                                onChange={(e) => setTier(e.target.value)}
                                disabled={creating || limitReached}
                                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 h-[42px]"
                            >
                                <option value="read">{t('profile.mcp.tiers.read')}</option>
                                <option value="write">{t('profile.mcp.tiers.write')}</option>
                                <option value="delete">{t('profile.mcp.tiers.delete')}</option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="mcp-token-expiry"
                                className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1"
                            >
                                {t('profile.mcp.expiry_label')}
                            </label>
                            <select
                                id="mcp-token-expiry"
                                value={expiry}
                                onChange={(e) => setExpiry(e.target.value)}
                                disabled={creating || limitReached}
                                className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-400 rounded-xl bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-primary-500 dark:focus:ring-primary-400 h-[42px]"
                            >
                                {EXPIRY_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {t(opt.labelKey)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                        {limitReached ? (
                            <p className="text-xs text-error-600 dark:text-error-400">
                                {t('profile.mcp.limit_reached', { max: MAX_ACTIVE_TOKENS })}
                            </p>
                        ) : (
                            <span className="text-xs text-neutral-500 dark:text-neutral-400">
                                {t('profile.mcp.rate_limit_hint')}
                            </span>
                        )}

                        <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            disabled={creating || limitReached || !name.trim()}
                            className="self-start sm:self-auto"
                        >
                            {creating ? t('profile.mcp.creating') : t('profile.mcp.create_button')}
                        </Button>
                    </div>
                </form>

                {/* Active Tokens List */}
                {loading ? (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                        {t('common.loading')}
                    </p>
                ) : tokens.length === 0 ? (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 italic">
                        {t('profile.mcp.empty')}
                    </p>
                ) : (
                    <div className="space-y-2.5">
                        {tokens.map((item) => {
                            const badgeClass = TIER_BADGE_CLASSES[item.tier] || TIER_BADGE_CLASSES.read;
                            return (
                                <div
                                    key={item.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-700"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-semibold text-neutral-900 dark:text-neutral-50 truncate">
                                                {item.name}
                                            </span>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${badgeClass}`}>
                                                {t(`profile.mcp.tiers.${item.tier}`, item.tier)}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                                            <span className="font-mono text-neutral-700 dark:text-neutral-300">
                                                {item.prefix}...
                                            </span>
                                            <span>
                                                {t('profile.mcp.expires_label')}:{' '}
                                                {formatDate(item.expires_at, t('profile.mcp.never'))}
                                            </span>
                                            <span>
                                                {t('profile.mcp.last_used_label')}:{' '}
                                                {formatDate(item.last_used_at, t('profile.mcp.never_used'))}
                                            </span>
                                        </div>
                                    </div>

                                    <Button
                                        variant="danger"
                                        size="sm"
                                        onClick={() => setPendingRevoke(item)}
                                        className="shrink-0 self-start sm:self-center"
                                    >
                                        {t('profile.mcp.revoke')}
                                    </Button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            <McpSetupGuideModal
                isOpen={showGuideModal}
                onClose={() => setShowGuideModal(false)}
                token={createdToken?.token || ''}
            />

            <ConfirmationModal
                isOpen={Boolean(pendingRevoke)}
                onClose={() => !revoking && setPendingRevoke(null)}
                onConfirm={handleConfirmRevoke}
                title={t('profile.mcp.revoke_confirm_title')}
                message={t('profile.mcp.revoke_confirm_msg', { name: pendingRevoke?.name || '' })}
                confirmLabel={t('profile.mcp.revoke')}
                loading={revoking}
            />
        </>
    );
};

export default McpAccessSection;
