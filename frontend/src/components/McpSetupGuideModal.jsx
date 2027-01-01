import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from './Modal';
import { Alert, Button } from './ui';
import { getMcpServerUrl } from '../utils/mcpUtils';

const TOKEN_PLACEHOLDER = '<YOUR_EFLI_PAT>';

const TABS = [
    { id: 'claude', labelKey: 'profile.mcp.guide.tabs.claude' },
    { id: 'cursor', labelKey: 'profile.mcp.guide.tabs.cursor' },
    { id: 'antigravity', labelKey: 'profile.mcp.guide.tabs.antigravity' },
    { id: 'generic', labelKey: 'profile.mcp.guide.tabs.generic' },
];

const buildSnippets = (mcpUrl, tokenValue) => {
    const authHeader = `Bearer ${tokenValue}`;

    return {
        claudeCli: `claude mcp add --transport http efli ${mcpUrl} --header "Authorization: ${authHeader}"`,
        claudeJson: JSON.stringify(
            {
                mcpServers: {
                    efli: {
                        type: 'http',
                        url: mcpUrl,
                        headers: {
                            Authorization: authHeader,
                        },
                    },
                },
            },
            null,
            2,
        ),
        cursor: JSON.stringify(
            {
                mcpServers: {
                    efli: {
                        url: mcpUrl,
                        headers: {
                            Authorization: authHeader,
                        },
                    },
                },
            },
            null,
            2,
        ),
        antigravity: JSON.stringify(
            {
                mcpServers: {
                    efli: {
                        serverUrl: mcpUrl,
                        headers: {
                            Authorization: authHeader,
                        },
                    },
                },
            },
            null,
            2,
        ),
        generic: JSON.stringify(
            {
                transport: 'streamable-http',
                url: mcpUrl,
                headers: {
                    Authorization: authHeader,
                },
            },
            null,
            2,
        ),
    };
};

const CodeBlock = ({ label, code, copyKey, copiedKey, onCopy, copyLabel, copiedLabel }) => (
    <div>
        {label && (
            <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                    {label}
                </span>
            </div>
        )}
        <div className="relative">
            <pre className="p-3.5 pr-20 rounded-xl bg-neutral-900 text-neutral-100 text-xs sm:text-sm overflow-x-auto font-mono leading-relaxed border border-neutral-700">
                <code>{code}</code>
            </pre>
            <button
                type="button"
                onClick={() => onCopy(code, copyKey)}
                className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-neutral-700 hover:bg-neutral-600 text-neutral-100 transition-colors"
            >
                {copiedKey === copyKey ? copiedLabel : copyLabel}
            </button>
        </div>
    </div>
);

const McpSetupGuideModal = ({ isOpen, onClose, token = '' }) => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState('claude');
    const [copiedKey, setCopiedKey] = useState('');
    const [copyError, setCopyError] = useState('');
    const copyTimerRef = useRef(null);

    const mcpUrl = getMcpServerUrl();
    const hasToken = Boolean(token);
    const tokenValue = hasToken ? token : TOKEN_PLACEHOLDER;
    const snippets = buildSnippets(mcpUrl, tokenValue);

    useEffect(() => {
        return () => {
            if (copyTimerRef.current) {
                window.clearTimeout(copyTimerRef.current);
            }
        };
    }, []);

    const handleCopy = async (text, key) => {
        setCopyError('');
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard API unavailable');
            }
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            if (copyTimerRef.current) {
                window.clearTimeout(copyTimerRef.current);
            }
            copyTimerRef.current = window.setTimeout(() => setCopiedKey(''), 2000);
        } catch {
            setCopyError(t('profile.mcp.copy_failed'));
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={t('profile.mcp.guide.title')}
            maxWidthClass="max-w-2xl"
        >
            <div className="space-y-4">
                <p className="text-sm text-neutral-600 dark:text-neutral-300">
                    {t('profile.mcp.guide.intro')}
                </p>

                {hasToken && (
                    <Alert variant="info" className="text-sm">
                        {t('profile.mcp.guide.token_prefilled')}
                    </Alert>
                )}

                {copyError && (
                    <Alert variant="error" className="text-sm">
                        {copyError}
                    </Alert>
                )}

                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-neutral-200/70 dark:bg-neutral-900/60 border border-neutral-300 dark:border-neutral-700">
                    <div className="min-w-0">
                        <div className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                            {t('profile.mcp.guide.endpoint_label')}
                        </div>
                        <div className="text-sm font-mono text-neutral-900 dark:text-neutral-100 truncate">
                            {mcpUrl}
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopy(mcpUrl, 'endpoint')}
                        className="shrink-0"
                    >
                        {copiedKey === 'endpoint' ? t('profile.mcp.copied') : t('profile.mcp.copy')}
                    </Button>
                </div>

                {/* Client Tabs */}
                <div
                    role="tablist"
                    aria-label={t('profile.mcp.guide.title')}
                    className="flex flex-wrap gap-1.5 border-b border-neutral-200 dark:border-neutral-700 pb-2"
                >
                    {TABS.map((tab) => {
                        const isSelected = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                                    isSelected
                                        ? 'bg-primary-600 text-white dark:bg-primary-500'
                                        : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                                }`}
                            >
                                {t(tab.labelKey)}
                            </button>
                        );
                    })}
                </div>

                {/* Tab Content */}
                <div className="space-y-3">
                    {activeTab === 'claude' && (
                        <>
                            <p className="text-sm text-neutral-600 dark:text-neutral-300">
                                {t('profile.mcp.guide.claude_desc')}
                            </p>
                            <CodeBlock
                                label={t('profile.mcp.guide.claude_cli_label')}
                                code={snippets.claudeCli}
                                copyKey="claudeCli"
                                copiedKey={copiedKey}
                                onCopy={handleCopy}
                                copyLabel={t('profile.mcp.copy')}
                                copiedLabel={t('profile.mcp.copied')}
                            />
                            <CodeBlock
                                label={t('profile.mcp.guide.claude_json_label')}
                                code={snippets.claudeJson}
                                copyKey="claudeJson"
                                copiedKey={copiedKey}
                                onCopy={handleCopy}
                                copyLabel={t('profile.mcp.copy')}
                                copiedLabel={t('profile.mcp.copied')}
                            />
                        </>
                    )}

                    {activeTab === 'cursor' && (
                        <>
                            <p className="text-sm text-neutral-600 dark:text-neutral-300">
                                {t('profile.mcp.guide.cursor_desc')}
                            </p>
                            <CodeBlock
                                label="~/.cursor/mcp.json"
                                code={snippets.cursor}
                                copyKey="cursor"
                                copiedKey={copiedKey}
                                onCopy={handleCopy}
                                copyLabel={t('profile.mcp.copy')}
                                copiedLabel={t('profile.mcp.copied')}
                            />
                        </>
                    )}

                    {activeTab === 'antigravity' && (
                        <>
                            <p className="text-sm text-neutral-600 dark:text-neutral-300">
                                {t('profile.mcp.guide.antigravity_desc')}
                            </p>
                            <CodeBlock
                                label="mcp_config.json"
                                code={snippets.antigravity}
                                copyKey="antigravity"
                                copiedKey={copiedKey}
                                onCopy={handleCopy}
                                copyLabel={t('profile.mcp.copy')}
                                copiedLabel={t('profile.mcp.copied')}
                            />
                        </>
                    )}

                    {activeTab === 'generic' && (
                        <>
                            <p className="text-sm text-neutral-600 dark:text-neutral-300">
                                {t('profile.mcp.guide.generic_desc')}
                            </p>
                            <CodeBlock
                                label={t('profile.mcp.guide.generic_json_label')}
                                code={snippets.generic}
                                copyKey="generic"
                                copiedKey={copiedKey}
                                onCopy={handleCopy}
                                copyLabel={t('profile.mcp.copy')}
                                copiedLabel={t('profile.mcp.copied')}
                            />
                        </>
                    )}
                </div>

                {/* Permission tiers & Rate limits */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-neutral-200 dark:border-neutral-700">
                    <div className="p-3 rounded-xl bg-neutral-200/50 dark:bg-neutral-900/50">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-700 dark:text-neutral-200 mb-1.5">
                            {t('profile.mcp.guide.tiers_title')}
                        </h4>
                        <ul className="space-y-1 text-xs text-neutral-600 dark:text-neutral-400">
                            <li>
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                    {t('profile.mcp.tiers.read')}:
                                </span>{' '}
                                {t('profile.mcp.guide.tier_read_note')}
                            </li>
                            <li>
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                    {t('profile.mcp.tiers.write')}:
                                </span>{' '}
                                {t('profile.mcp.guide.tier_write_note')}
                            </li>
                            <li>
                                <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                                    {t('profile.mcp.tiers.delete')}:
                                </span>{' '}
                                {t('profile.mcp.guide.tier_delete_note')}
                            </li>
                        </ul>
                    </div>

                    <div className="p-3 rounded-xl bg-neutral-200/50 dark:bg-neutral-900/50">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-700 dark:text-neutral-200 mb-1.5">
                            {t('profile.mcp.guide.limits_title')}
                        </h4>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                            {t('profile.mcp.guide.limits_note')}
                        </p>
                    </div>
                </div>

                <div className="flex justify-end pt-1">
                    <Button variant="secondary" size="sm" onClick={onClose}>
                        {t('common.close')}
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default McpSetupGuideModal;
