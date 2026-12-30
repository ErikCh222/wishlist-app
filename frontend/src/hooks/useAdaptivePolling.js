import { useEffect, useRef } from 'react';

const TERMINAL_STATUSES = new Set([401, 403, 404]);

/**
 * Visibility-aware polling hook with AbortController cancellation.
 *
 * - Pauses automatically when the browser tab is hidden (`document.hidden`)
 *   or when `paused` is true (e.g. during inline editing, drag-and-drop, or
 *   in-flight optimistic mutations).
 * - Prevents overlapping requests and aborts in-flight polls on unmount.
 * - Permanently halts polling for the current lifecycle if `pollFn` rejects
 *   with 401, 403, or 404 (resetting when `resetKey` changes).
 */
export const useAdaptivePolling = (
    pollFn,
    { enabled = true, paused = false, intervalMs = 25000, resetKey = null } = {},
) => {
    const pollFnRef = useRef(pollFn);
    const haltedRef = useRef(false);

    useEffect(() => {
        pollFnRef.current = pollFn;
    }, [pollFn]);

    useEffect(() => {
        haltedRef.current = false;
    }, [resetKey]);

    useEffect(() => {
        if (!enabled || paused) {
            return undefined;
        }

        let activeController = null;
        let inFlight = false;
        let lastRunAt = Date.now();

        const runPoll = async () => {
            if (haltedRef.current || inFlight) return;
            if (typeof document !== 'undefined' && document.hidden) return;

            inFlight = true;
            const controller = new AbortController();
            activeController = controller;
            lastRunAt = Date.now();

            try {
                await pollFnRef.current(controller.signal);
            } catch (err) {
                const status = err?.response?.status;
                if (TERMINAL_STATUSES.has(status)) {
                    haltedRef.current = true;
                }
            } finally {
                if (activeController === controller) {
                    activeController = null;
                }
                inFlight = false;
            }
        };

        const intervalId = window.setInterval(runPoll, intervalMs);

        const handleVisibilityChange = () => {
            if (!document.hidden && Date.now() - lastRunAt >= intervalMs) {
                runPoll();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            if (activeController) {
                activeController.abort();
            }
        };
    }, [enabled, paused, intervalMs, resetKey]);
};
