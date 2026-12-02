// Date, size and text formatting helpers.
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
export function formatDate(value) {
    if (!value) return '';
    const date = new Date(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value + 'T00:00:00Z' : value);
    return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

export function todayUtc() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

export function daysUntil(value) {
    if (!value) return null;
    const date = Date.parse(String(value).slice(0, 10) + 'T00:00:00Z');
    return Number.isNaN(date) ? null : Math.round((date - todayUtc()) / 86400000);
}

export function dueLabel(task) {
    if (task.status === 'completed') return { text: 'Completed', tone: 'ok' };
    const days = daysUntil(task.deadline);
    if (days === null) return { text: 'No deadline', tone: 'muted' };
    if (days < 0) return { text: 'Overdue by ' + -days + (days === -1 ? ' day' : ' days'), tone: 'danger' };
    if (days === 0) return { text: 'Due today', tone: 'warn' };
    return { text: days + (days === 1 ? ' day left' : ' days left'), tone: days <= 3 ? 'warn' : 'muted' };
}

export const label = value => (value || 'unknown').replaceAll('_', ' ');
export const words = value => value.trim().split(/\s+/).filter(Boolean).length;
export function bytes(size) {
    if (!size && size !== 0) return '';
    return size < 1024 * 1024 ? Math.max(1, Math.round(size / 1024)) + ' KB' : (size / 1048576).toFixed(1) + ' MB';
}

export function initials(name = '') {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'D';
}

export function debounce(fn, wait = 300) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), wait); };
}
