// Completed projects (reached from Profile): completed and cancelled requests.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate } from '../../core/format.js';
import { skeleton, emptyState } from '../../core/ui.js';
import { navigate } from '../../router.js';
import { statusPill } from './shared.js';
import { projectListView } from './project-list-view.js';

export function renderCompleted(page) {
    let version = 0;
    let pageNo = 1;
    const list = projectListView({ card, kind: 'completed' });
    let records = [];
    list.feedback(...skeleton(3));
    const more = h('button', { type: 'button', class: 'btn ghost block', hidden: true, onclick: () => load(pageNo + 1) }, 'Load more');
    page.append(h('header', { class: 'page-head' },
        h('a', { class: 'icon-btn', href: '#/profile', 'aria-label': 'Back to profile' }, icon('back')),
        h('div', {}, h('h1', {}, 'Completed Projects'), h('p', {}, 'Completed and cancelled requests.'))), list.element, more);

    function card(p, i) {
        return h('li', { class: 'compact-card spot', style: { '--i': i }, tabindex: '0', role: 'link',
            onclick: () => navigate('/projects/' + p.id), onkeydown: e => { if (e.key === 'Enter') navigate('/projects/' + p.id); } },
        h('span', { class: 'cc-icon' }, icon('project', 'project-ico')),
        h('div', { class: 'cc-text' }, h('strong', {}, p.project_name), h('small', {}, [p.brand, formatDate(p.requested_at)].filter(Boolean).join(' · '))),
        statusPill(p.status), icon('arrow', 'go'));
    }

    async function load(target) {
        const mine = ++version;
        try {
            const result = await api('work-requests/my-requests?' + new URLSearchParams({ tab: 'completed', page: target, limit: 15 }));
            if (mine !== version) return;
            records = target === 1 ? result.data : records.concat(result.data);
            if (records.length) list.show(records);
            else list.feedback(h('li', { class: 'empty-li' }, emptyState('No closed projects yet', 'Completed and cancelled requests will appear here.', 'checkCircle')));
            pageNo = target;
            more.hidden = target >= (result.pagination?.total_pages || 1);
        } catch (error) {
            if (mine === version && !error.stale) list.feedback(h('li', { class: 'empty-li' }, emptyState('Could not load projects', error.message, 'alert')));
        }
    }
    load(1);
    return () => { version++; list.destroy(); };
}
