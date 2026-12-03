// Profile: identity card plus the reference profile menu.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { initials } from '../../core/format.js';
import { modal, toast } from '../../core/ui.js';

import { standInSection } from './stand-in.js';
import { sessionSection } from './sessions.js';

// Modules from the reference profile menu that are not yet part of the revamp backend.
// Apply Leave is intentionally absent: it belongs to Digilabs staff only, never to PMT requesters.
const upcoming = [['book', 'Guidebook'], ['users', 'Medical Representative list'], ['stethoscope', 'Doctor list']];

function showHelp() {
    modal({ title: 'Help centre', body: h('div', { class: 'stand-in-form' },
        h('p', {}, 'Open a project’s Output tab to preview and approve shared work or request a change.'),
        h('p', {}, 'When you’re away, use Set a stand-in to assign a colleague from your division. Their pending reviews appear in Projects.')),
        actions: [{ label: 'Close' }] });
}

export function renderProfile(page, { signOut }) {
    const controller = new AbortController();
    const hero = h('section', { class: 'profile-hero' }, h('div', { class: 'ph-glow' }),
        h('span', { class: 'avatar xl sk' }), h('div', { class: 'ph-text' }, h('span', { class: 'sk sk-title light' }), h('span', { class: 'sk sk-chip light' })));
    const menu = h('ul', { class: 'menu-list' },
        h('li', { style: { '--i': 0 } }, h('a', { href: '#/completed' }, icon('checkCircle'), h('span', {}, 'Completed projects'), icon('arrow', 'go'))),
        upcoming.map(([ic, text], i) => h('li', { style: { '--i': i + 1 } }, h('button', { type: 'button', onclick: () => toast(text + ' is coming to the revamp soon.') },
            icon(ic), h('span', {}, text), h('span', { class: 'soon' }, 'Soon')))));
    page.append(h('header', { class: 'page-head profile-page-head' }, h('h1', {}, 'Profile'),
        h('button', { type: 'button', class: 'btn ghost', onclick: signOut }, icon('logout'), 'Sign out')),
        hero, standInSection(controller.signal), sessionSection(controller.signal), menu);

    api('workspace/profile', { signal: controller.signal }).then(({ data }) => {
        if (controller.signal.aborted) return;
        hero.replaceChildren(h('div', { class: 'ph-glow' }),
            h('span', { class: 'avatar xl' }, initials(data.name)),
            h('div', { class: 'ph-text' }, h('h2', {}, data.name || 'My account'), h('p', {}, data.email),
                h('p', {}, [data.role, data.department].filter(Boolean).join(' · '))),
            h('div', { class: 'ph-meta' },
                h('span', {}, data.designation || data.role),
                h('div', { class: 'tags' }, data.divisions.map(d => h('span', { class: 'tag light' }, d)))));

        const info = h('section', { class: 'profile-panel spot profile-actions' },
            h('button', { type: 'button', class: 'btn ghost', onclick: showHelp }, icon('book'), 'Help centre'),
            h('button', { type: 'button', class: 'btn ghost', onclick: () => modal({ title: 'What’s new',
                body: h('p', {}, 'Set a stand-in in Profile to keep project reviews moving while you’re away. Use Approve all in Output to review multiple items together.'),
                actions: [{ label: 'Close' }] }) }, icon('sparkle'), 'What’s new'),
            data.version ? h('span', { class: 'muted' }, 'DMap version ' + data.version) : null);
        hero.after(info);
    }).catch(error => {
        if (!controller.signal.aborted && !error.stale) hero.replaceChildren(h('div', { class: 'ph-text' }, h('h1', {}, 'Profile unavailable'), h('p', {}, error.message)));
    });
    return () => controller.abort();
}
