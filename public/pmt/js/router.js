// Minimal hash router: #/path/segments?query. Routes are matched in order.
const routes = [];
let current = null;
let notFound = null;

export function route(pattern, handler) {
    const keys = [];
    const regex = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, key) => { keys.push(key); return '([^/]+)'; }) + '/?$');
    routes.push({ regex, keys, handler });
}

export function fallback(handler) { notFound = handler; }

export function parseHash() {
    const raw = location.hash.replace(/^#/, '') || '/projects';
    const [path, query = ''] = raw.split('?');
    return { path, query: new URLSearchParams(query) };
}

export function navigate(path, { replace = false } = {}) {
    const target = '#' + path;
    if (location.hash === target) return resolve();
    if (replace) {
        history.replaceState(null, '', target);
        resolve();
    } else location.hash = target;
}

/** Update the query string of the current route without re-rendering. */
export function setQuery(values) {
    const { path, query } = parseHash();
    for (const [key, value] of Object.entries(values)) {
        if (value == null || value === '') query.delete(key);
        else query.set(key, value);
    }
    const qs = query.toString();
    history.replaceState(null, '', '#' + path + (qs ? '?' + qs : ''));
}

export function resolve() {
    const { path, query } = parseHash();
    for (const { regex, keys, handler } of routes) {
        const match = path.match(regex);
        if (match) {
            current?.cleanup?.();
            const params = Object.fromEntries(keys.map((key, i) => [key, decodeURIComponent(match[i + 1])]));
            current = handler({ params, query, path }) || null;
            return;
        }
    }
    notFound?.();
}

export function startRouter() {
    window.addEventListener('hashchange', resolve);
    resolve();
}

export function stopCurrent() {
    current?.cleanup?.();
    current = null;
}
