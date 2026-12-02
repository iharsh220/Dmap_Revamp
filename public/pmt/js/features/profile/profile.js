// Profile: identity card plus the reference profile menu.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { initials } from '../../core/format.js';
import { toast } from '../../core/ui.js';

// Modules from the reference profile menu that are not yet part of the revamp backend.
// Apply Leave is intentionally absent: it belongs to Digilabs staff only, never to PMT requesters.
const upcoming = [['book', 'Guidebook'], ['users', 'Medical Representative list'], ['stethoscope', 'Doctor list']];

export function renderProfile(page, { signOut }) {
    let alive = true;
    const hero = h('section', { class: 'profile-hero' }, h('div', { class: 'ph-glow' }),
        h('span', { class: 'avatar xl sk' }), h('div', { class: 'ph-text' }, h('span', { class: 'sk sk-title light' }), h('span', { class: 'sk sk-chip light' })));
    const menu = h('ul', { class: 'menu-list' },
        h('li', { style: { '--i': 0 } }, h('a', { href: '#/completed' }, icon('checkCircle'), h('span', {}, 'Completed projects'), icon('arrow', 'go'))),
        upcoming.map(([ic, text], i) => h('li', { style: { '--i': i + 1 } }, h('button', { type: 'button', onclick: () => toast(text + ' is coming to the revamp soon.') },
            icon(ic), h('span', {}, text), h('span', { class: 'soon' }, 'Soon')))),
        h('li', { style: { '--i': upcoming.length + 1 } }, h('button', { type: 'button', class: 'danger', onclick: signOut }, icon('logout'), h('span', {}, 'Log out'))));
    page.append(hero, menu);

    api('workspace/profile').then(({ data }) => {
        if (!alive) return;
        hero.replaceChildren(h('div', { class: 'ph-glow' }),
            h('span', { class: 'avatar xl' }, initials(data.name)),
            h('div', { class: 'ph-text' }, h('h1', {}, data.name || 'My account'), h('p', {}, [data.role, data.department].filter(Boolean).join(' · '))),
            h('div', { class: 'ph-meta' }, h('span', {}, data.email), h('div', { class: 'tags' }, data.divisions.map(d => h('span', { class: 'tag light' }, d)))));
    }).catch(error => {
        if (alive && !error.stale) hero.replaceChildren(h('div', { class: 'ph-text' }, h('h1', {}, 'Profile unavailable'), h('p', {}, error.message)));
    });
    return () => { alive = false; };
}
