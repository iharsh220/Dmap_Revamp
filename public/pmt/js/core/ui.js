// Reusable UI pieces: toasts, modal dialogs, skeletons, empty states, segmented tabs.
import { $, h, icon } from './dom.js';

/* ---------- Toasts ---------- */
export function toast(text, tone = 'info') {
    let stack = $('#toasts');
    if (!stack) stack = document.body.appendChild(h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' }));
    const item = h('div', { class: 'toast ' + tone }, icon(tone === 'error' ? 'alert' : 'checkCircle'), h('span', {}, text));
    stack.append(item);
    setTimeout(() => {
        item.classList.add('leaving');
        item.addEventListener('animationend', () => item.remove(), { once: true });
    }, tone === 'error' ? 6000 : 3600);
}

/* ---------- Modal ---------- */
export function modal({ title, body, actions = [], className = '' }) {
    const dialog = h('dialog', { class: 'modal ' + className, 'aria-label': title });
    const close = value => {
        dialog.classList.add('closing');
        setTimeout(() => { dialog.close(value); dialog.remove(); }, 180);
    };
    const footer = h('div', { class: 'modal-actions' }, actions.map(action => h('button', {
        type: 'button', class: action.class || 'btn ghost', onclick: () => action.onClick ? action.onClick(close) : close()
    }, action.label)));
    dialog.append(
        h('header', { class: 'modal-head' }, h('h2', {}, title),
            h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => close() }, icon('close'))),
        h('div', { class: 'modal-body' }, body), footer);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    document.body.append(dialog);
    dialog.showModal();
    return { dialog, close, footer };
}

/** Skeleton placeholder rows while lists load. */
export function skeleton(count = 3, cls = '') {
    return Array.from({ length: count }, (_, i) => h('li', { class: 'skeleton-card ' + cls, style: { '--i': i }, 'aria-hidden': 'true' },
        h('span', { class: 'sk sk-title' }), h('span', { class: 'sk sk-bar' }), h('span', { class: 'sk sk-chip' })));
}

export function emptyState(title, text, iconName = 'inbox') {
    return h('div', { class: 'empty' }, h('div', { class: 'empty-art' }, icon(iconName)), h('h3', {}, title), text && h('p', {}, text));
}

/** Segmented task tabs with a sliding indicator. */
export function segmented(items, active, onSelect, ariaLabel) {
    const wrap = h('div', { class: 'segmented', role: 'tablist', 'aria-label': ariaLabel });
    const indicator = h('span', { class: 'seg-indicator', 'aria-hidden': 'true' });
    const move = () => {
        const current = wrap.querySelector('[aria-selected="true"]');
        if (!current) return;
        indicator.style.width = current.offsetWidth + 'px';
        indicator.style.transform = 'translateX(' + current.offsetLeft + 'px)';
    };
    wrap.append(indicator, ...items.map(([value, text, badge, count]) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(value === active), dataset: { value },
        onclick: event => {
            for (const button of wrap.querySelectorAll('[role=tab]')) button.setAttribute('aria-selected', String(button === event.currentTarget));
            move();
            onSelect(value);
        }
    }, text, badge ? h('span', { class: 'tab-dot', 'aria-label': badge }) : null,
    h('span', { class: 'tab-count', hidden: count == null }, count ?? ''))));
    /** Update the small count chip on a tab, e.g. wrap.setCount('archive', 3). */
    wrap.setCount = (value, count) => {
        const chip = wrap.querySelector('[data-value="' + value + '"] .tab-count');
        if (!chip) return;
        const changed = chip.textContent !== String(count);
        chip.textContent = count;
        chip.hidden = count == null;
        if (changed) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }
        move();
    };
    requestAnimationFrame(() => requestAnimationFrame(move));
    new ResizeObserver(move).observe(wrap);
    return wrap;
}

