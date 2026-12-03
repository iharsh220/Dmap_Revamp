// Session storage and authenticated API client.
import { beginLoading, loadingMessage } from './loader.js';
const sessionKey = 'dmap.pmt.session';
const apiBase = new URL('../api/', location.href);
let session = null;
let sessionVersion = 0;
const signOutHandlers = [];
const activityHandlers = [];

try { session = JSON.parse(sessionStorage.getItem(sessionKey)); } catch { sessionStorage.removeItem(sessionKey); }

export const getSession = () => session;

export function setSession(value) {
    session = value;
    sessionVersion++;
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(sessionKey);
}

export function onSignOut(handler) { signOutHandlers.push(handler); }

export function onServerActivity(handler) { activityHandlers.push(handler); }

export function endSession(reason = '') {
    setSession(null);
    for (const handler of signOutHandlers) handler(reason);
}

export async function api(endpoint, { background, loadingText, ...options } = {}) {
    const finish = beginLoading({ background, message: loadingText || loadingMessage(endpoint, options.method) });
    try {
        return await request(endpoint, { ...options, background });
    } finally {
        finish();
    }
}

async function request(endpoint, { responseType, background, ...options }) {
    const version = sessionVersion;
    const headers = new Headers(options.headers);
    if (background) headers.set('X-DMap-Background', '1');
    if (session) headers.set('Authorization', 'Bearer ' + session.accessToken);
    let body = options.body;
    if (body && !(body instanceof FormData) && typeof body === 'object') {
        headers.set('Content-Type', 'application/json');
        body = JSON.stringify(body);
    }
    let response;
    try {
        response = await fetch(new URL(endpoint, apiBase), { ...options, body, headers, signal: options.signal || AbortSignal.timeout(45000) });
    } catch (error) {
        if (error.name === 'AbortError') throw error;
        throw new Error(error.name === 'TimeoutError' ? 'The server took too long to respond.' : 'Could not reach DMap. Check your connection and try again.');
    }
    if (responseType === 'blob' && response.ok) {
        const blob = await response.blob();
        if (version !== sessionVersion) throw Object.assign(new Error('Your session changed.'), { stale: true });
        return blob;
    }
    const payload = await response.json().catch(() => null);
    if (version !== sessionVersion) throw Object.assign(new Error('Your session changed.'), { stale: true });
    if (response.status === 401 && session) {
        const message = payload?.code === 'SESSION_IDLE_TIMEOUT' ? payload.error : 'Your session ended. Sign in again.';
        endSession(message);
        throw Object.assign(new Error(message), { stale: true });
    }
    if (!response.ok || payload?.success !== true) {
        const showServiceError = response.status === 503 && payload?.code === 'EMAIL_UNAVAILABLE';
        throw Object.assign(new Error(response.status >= 500 && !showServiceError ? 'DMap could not complete the request. Try again later.'
            : payload?.error || payload?.message || 'The server did not return the expected response.'), { status: response.status });
    }
    if (!background && session) {
        for (const handler of activityHandlers) handler();
    }
    return payload;
}

