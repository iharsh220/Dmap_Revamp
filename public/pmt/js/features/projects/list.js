// Projects landing: search, In progress / Pending tabs, quick filter, task segment cards, auto refresh.
import { h, icon } from '../../core/dom.js';
import { api, getSession } from '../../core/api.js';
import { countUp } from '../../core/effects.js';
import { debounce, daysUntil } from '../../core/format.js';
import { segmented, skeleton, emptyState, toast } from '../../core/ui.js';
import { navigate, setQuery } from '../../router.js';
import { segmentBar, projectCallout, dateChip, latestDeadline, quickFilters, needsPmtReview } from './shared.js';
import { delegatedReviews } from './delegated-reviews.js';
import { projectListView, taskList } from './project-list-view.js';

const tabs = { inprogress: 'In Progress', pending: 'Pending' };
const empty = {
    inprogress: ['No projects in progress', 'Accepted projects appear here once the creative team starts work.'],
    pending: ['No pending projects here!', 'All your projects have been accepted and work is in progress.']
};

export function projectCard(project, { index = 0, showOwner = false } = {}) {
    const tasks = project.tasks || [];
    const open = () => navigate('/projects/' + project.id);
    const expand = h('button', { type: 'button', class: 'expand-btn', 'aria-expanded': 'false', 'aria-label': 'Show tasks for ' + project.project_name }, icon('plus'));
    const drawer = h('div', { class: 'card-drawer' }, h('div', {}, tasks.length ? taskList(tasks) : h('p', { class: 'muted' }, 'No tasks yet.')));
    expand.addEventListener('click', event => {
        event.stopPropagation();
        const isOpen = card.classList.toggle('expanded');
        expand.setAttribute('aria-expanded', String(isOpen));
        expand.replaceChildren(icon(isOpen ? 'minus' : 'plus'));
    });
    const card = h('li', { class: 'project-card spot' + (needsPmtReview(project) ? ' project-needs-review' : ''), style: { '--i': index }, tabindex: '0', role: 'link', 'aria-label': 'Open ' + project.project_name,
        onclick: open, onkeydown: e => { if (e.key === 'Enter' && e.target === card) open(); } },
    h('div', { class: 'pc-head' }, expand, icon('project', 'project-ico'),
        h('div', { class: 'pc-title' }, h('h3', {}, project.project_name),
            h('small', {}, [showOwner && project['requester.name'], project.brand].filter(Boolean).join(' · ') || '#' + project.id)),
        dateChip(latestDeadline(tasks) || project.requested_at)),
    project.status !== 'pending' && tasks.length ? segmentBar(tasks) : h('div', { class: 'segments placeholder' }),
    h('div', { class: 'pc-foot' }, projectCallout(project), h('span', { class: 'go' }, icon('arrow'))),
    drawer);
    return card;
}

export function renderProjects(page, query) {
    let tab = tabs[query.get('tab')] ? query.get('tab') : 'inprogress';
    let filter = quickFilters[query.get('filter')] ? query.get('filter') : 'all';
    let search = query.get('q') || '';
    let pageNo = 1;
    let rows = [];
    let totalPages = 1;
    let version = 0;
    let loading = false;
    const delegationController = new AbortController();
    const assigned = delegatedReviews(delegationController.signal);

    const list = projectListView({ card: (project, index) => projectCard(project, { index }) });
    const more = h('button', { type: 'button', class: 'btn ghost block', hidden: true, onclick: () => load(pageNo + 1) }, 'Load more');
    const searchInput = h('input', { type: 'search', placeholder: 'Search for a project', value: search, maxlength: 100, 'aria-label': 'Search projects' });
    const filterLabel = h('span', {}, filter === 'all' ? 'Filter' : quickFilters[filter][0]);
    const menu = h('div', { class: 'menu', role: 'menu', hidden: true }, Object.entries(quickFilters).map(([key, [text]]) =>
        h('button', { type: 'button', role: 'menuitemradio', dataset: { key }, 'aria-checked': String(key === filter), onclick: () => {
            filter = key;
            filterLabel.textContent = key === 'all' ? 'Filter' : text;
            filterButton.classList.toggle('on', key !== 'all');
            menu.querySelectorAll('[role=menuitemradio]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.key === key)));
            menu.hidden = true;
            setQuery({ filter: key === 'all' ? null : key });
            draw();
        } }, text)));
    const filterButton = h('button', { type: 'button', class: 'chip-btn' + (filter !== 'all' ? ' on' : ''), 'aria-haspopup': 'menu',
        onclick: e => { e.stopPropagation(); menu.hidden = !menu.hidden; } }, filterLabel, icon('filter'));
    const closeMenu = () => { menu.hidden = true; };
    document.addEventListener('click', closeMenu);
    const refresh = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Refresh', title: 'Refresh', onclick: () => {
        refresh.classList.add('spin');
        assigned.load();
        loadSummary(); load(1).finally(() => setTimeout(() => refresh.classList.remove('spin'), 400));
    } }, icon('refresh'));

    const hour = new Date().getHours();
    const firstName = (getSession()?.name || '').trim().split(/\s+/)[0] || 'there';
    const kpi = (key, text, iconName, tone, hint) => h('button', { type: 'button', class: 'kpi spot tone-' + tone, dataset: { kpi: key } },
        h('span', { class: 'kpi-ico' }, icon(iconName)), h('strong', { class: 'kpi-num' }, '–'), h('span', { class: 'kpi-label' }, text), h('small', {}, hint));
    const kpis = h('div', { class: 'kpis' },
        kpi('inprogress', 'In progress', 'trend', 'violet', 'Accepted & running'),
        kpi('pending', 'Pending', 'clock', 'amber', 'Awaiting acceptance'),
        kpi('review', 'Need your approval', 'alert', 'rose', 'Projects with output to review'),
        kpi('due', 'Due this week', 'calendar', 'cyan', 'Tasks due in 7 days'));
    const hero = h('section', { class: 'hero' },
        h('div', { class: 'hero-copy' },
            h('p', { class: 'eyebrow' }, new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())),
            h('h1', {}, (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening') + ', ', h('span', { class: 'grad-text' }, firstName)),
            h('p', {}, 'Follow your requests as the creative team turns them into tasks.'),
            h('div', { class: 'hero-actions' }, h('a', { class: 'btn primary', href: '#/projects/new' }, icon('plus'), 'New request'), refresh)));
    kpis.addEventListener('click', event => {
        const key = event.target.closest('[data-kpi]')?.dataset.kpi;
        if (!key) return;
        const target = key === 'pending' ? ['pending', 'all'] : ['inprogress', key === 'review' ? 'review' : key === 'due' ? 'upcoming' : 'all'];
        page.querySelector('[role=tab][data-value="' + target[0] + '"]')?.click();
        page.querySelector('.menu [data-key="' + target[1] + '"]')?.click();
        page.querySelector('.toolbar')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    async function loadSummary() {
        try {
            const [active, pending] = await Promise.all([
                api('work-requests/my-requests?' + new URLSearchParams({ tab: 'inprogress', page: 1, limit: 50 }), { background: true }),
                api('work-requests/my-requests?' + new URLSearchParams({ tab: 'pending', page: 1, limit: 1 }), { background: true })
            ]);
            const tasks = active.data.flatMap(p => p.tasks || []);
            const values = {
                inprogress: active.pagination?.total ?? active.data.length,
                pending: pending.pagination?.total ?? pending.data.length,
                review: active.data.filter(needsPmtReview).length,
                due: tasks.filter(t => { const d = daysUntil(t.deadline); return t.status !== 'completed' && d !== null && d >= 0 && d <= 7; }).length
            };
            for (const [key, value] of Object.entries(values)) countUp(kpis.querySelector('[data-kpi="' + key + '"] .kpi-num'), value);
        } catch { /* KPIs are decorative; the list shows errors */ }
    }

    page.append(
        hero, assigned.section, kpis,
        h('label', { class: 'search' }, icon('search'), searchInput),
        h('div', { class: 'toolbar' }, segmented(Object.entries(tabs), tab, value => { tab = value; setQuery({ tab }); load(1); }, 'Project status'),
            h('div', { class: 'menu-wrap' }, filterButton, menu)),
        h('section', { class: 'results', 'aria-live': 'polite' }, list.element, more),
        h('a', { class: 'fab', href: '#/projects/new' }, icon('plus'), h('span', {}, 'New')));

    searchInput.addEventListener('input', debounce(() => { search = searchInput.value.trim(); setQuery({ q: search }); load(1); }, 350));

    function draw() {
        const visible = rows.filter(quickFilters[filter][1]);
        if (!visible.length) {
            const [title, text] = filter !== 'all' && rows.length ? ['Nothing matches this filter', 'Try a different filter or tab.']
                : search ? ['No matching projects', 'Try a different project or brand name.'] : empty[tab];
            list.feedback(h('li', { class: 'empty-li' }, emptyState(title, text)));
        } else {
            list.show(visible);
        }
        more.hidden = pageNo >= totalPages;
    }

    async function load(target, background = false) {
        const mine = ++version;
        loading = true;
        if (!background && target === 1) list.feedback(...skeleton(3));
        more.disabled = true;
        try {
            const params = new URLSearchParams({ tab, page: target, limit: 15 });
            if (search) params.set('search', search);
            const result = await api('work-requests/my-requests?' + params, { background });
            if (mine !== version) return;
            rows = target === 1 ? result.data : rows.concat(result.data);
            pageNo = target;
            totalPages = result.pagination?.total_pages || 1;
            draw();
        } catch (error) {
            if (mine !== version || error.stale) return;
            if (background) return;
            list.feedback(h('li', { class: 'empty-li' }, emptyState('Could not load projects', error.message, 'alert'),
                h('button', { type: 'button', class: 'btn ghost', onclick: () => load(target) }, 'Try again')));
        } finally {
            if (mine === version) { loading = false; more.disabled = false; }
        }
    }

    load(1);
    loadSummary();
    assigned.load(1, true);
    // Keep the landing fresh while visible (reference refreshes in the background).
    const timer = setInterval(() => {
        if (!document.hidden) {
            assigned.load(1, true);
            if (!loading && pageNo === 1) load(1, true);
        }
    }, 25000);
    const flash = sessionStorage.getItem('dmap.flash');
    if (flash) { sessionStorage.removeItem('dmap.flash'); toast(flash, 'success'); }
    return () => { delegationController.abort(); clearInterval(timer); list.destroy(); document.removeEventListener('click', closeMenu); version++; };
}
