// Tracks user activity while signed in, keeps the server session alive via periodic
// heartbeats when active, and signs out automatically after 30 minutes of inactivity.

const defaultTimeoutMs = 30 * 60 * 1000;
const heartbeatIntervalMs = 5 * 60 * 1000;
const checkIntervalMs = 30 * 1000;
const activityEvents = ['pointerdown', 'keydown', 'input', 'scroll', 'touchstart', 'wheel'];

export function createIdleMonitor({ onIdle, onHeartbeat }) {
    let active = false;
    let timeoutMs = defaultTimeoutMs;
    let lastActivityAt = 0;
    let lastServerSyncAt = 0;
    let timerId = null;
    let syncing = false;

    function recordActivity() {
        if (!active) return;
        const now = Date.now();
        if (now - lastActivityAt >= timeoutMs) {
            triggerIdle();
            return;
        }
        lastActivityAt = now;
    }

    function markSynced() {
        if (!active) return;
        lastServerSyncAt = Date.now();
    }

    function triggerIdle() {
        if (!active) return;
        const minutes = Math.max(1, Math.round(timeoutMs / 60000));
        stop();
        onIdle(`You were signed out after ${minutes} minutes of inactivity. Sign in again.`);
    }

    async function check() {
        if (!active) return;
        const now = Date.now();
        if (now - lastActivityAt >= timeoutMs) {
            triggerIdle();
            return;
        }
        if (!syncing && lastActivityAt > lastServerSyncAt && now - lastServerSyncAt >= heartbeatIntervalMs) {
            syncing = true;
            try {
                await onHeartbeat();
                lastServerSyncAt = Date.now();
            } catch {
                // Auth errors (401) are handled by api.js; transient network errors retry next tick.
            } finally {
                syncing = false;
            }
        }
    }

    function onVisibilityOrFocus() {
        if (!active || document.visibilityState === 'hidden') return;
        check();
    }

    function start(nextTimeoutMs = defaultTimeoutMs) {
        timeoutMs = Number.isFinite(nextTimeoutMs) && nextTimeoutMs > 0 ? nextTimeoutMs : defaultTimeoutMs;
        const now = Date.now();
        lastActivityAt = now;
        lastServerSyncAt = now;
        if (active) return;
        active = true;
        for (const event of activityEvents) {
            document.addEventListener(event, recordActivity, { passive: true, capture: true });
        }
        document.addEventListener('visibilitychange', onVisibilityOrFocus);
        window.addEventListener('focus', onVisibilityOrFocus);
        timerId = setInterval(check, checkIntervalMs);
    }

    function stop() {
        if (!active) return;
        active = false;
        clearInterval(timerId);
        timerId = null;
        for (const event of activityEvents) {
            document.removeEventListener(event, recordActivity, { capture: true });
        }
        document.removeEventListener('visibilitychange', onVisibilityOrFocus);
        window.removeEventListener('focus', onVisibilityOrFocus);
    }

    return { start, stop, markSynced };
}
