// Theme preference: 'system' (default, follows the device), 'light' or 'dark'. Remembered per browser.
const key = 'dmap.theme';
const media = matchMedia('(prefers-color-scheme: dark)');
const listeners = [];
let preference = 'system';

export const themeOptions = [['system', 'System default'], ['light', 'Light'], ['dark', 'Dark']];

export function currentTheme() {
    return document.documentElement.dataset.theme || 'dark';
}

export function themePreference() {
    return preference;
}

function resolved() {
    return preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
}

function paint(animate) {
    const theme = resolved();
    if (theme === currentTheme() && document.documentElement.dataset.themePref === preference) return;
    const swap = () => {
        document.documentElement.dataset.theme = theme;
        document.documentElement.dataset.themePref = preference;
        document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#111117' : '#f7f7fb');
    };
    if (animate && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(swap);
    else swap();
    for (const listener of listeners) listener(preference, theme);
}

export function initTheme() {
    try {
        const saved = localStorage.getItem(key);
        if (['system', 'light', 'dark'].includes(saved)) preference = saved;
    } catch { /* storage blocked */ }
    paint(false);
    // Follow the device live while on "System default".
    media.addEventListener('change', () => { if (preference === 'system') paint(true); });
}

export function setTheme(next) {
    if (!['system', 'light', 'dark'].includes(next)) return;
    preference = next;
    try { localStorage.setItem(key, next); } catch { /* storage blocked */ }
    paint(true);
}

export function onThemeChange(listener) {
    listeners.push(listener);
}
