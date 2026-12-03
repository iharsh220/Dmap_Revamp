// My Team: projects requested by colleagues in the same divisions.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { debounce, initials, formatDate } from '../../core/format.js';
import { skeleton, emptyState } from '../../core/ui.js';
import { navigate, setQuery } from '../../router.js';
import { projectListView } from '../projects/project-list-view.js';
import { statusPill, segmentBar, latestDeadline, inReview } from '../projects/shared.js';

export function renderTeam(page, query) {
    let search = query.get('q') || '';
    let version = 0;
    let pageNo = 1;
    const list = projectListView({ card: row, kind: 'team' });
    let records = [];
    const more = h('button', { type: 'button', class: 'btn ghost block', hidden: true, onclick: () => load(pageNo + 1) }, 'Load more');
    const input = h('input', { type: 'search', placeholder: 'Search for a project', value: search, maxlength: 100, 'aria-label': 'Search team projects' });
    const total = h('span', { class: 'count-chip' });
    page.append(
        h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Team Projects'), h('p', {}, 'Projects shared within your divisions.'))),
        h('label', { class: 'search' }, icon('search'), input),
        h('div', { class: 'toolbar' }, h('span', { class: 'chip-static' }, 'All projects', total)),
        list.element, more);
    input.addEventListener('input', debounce(() => { search = input.value.trim(); setQuery({ q: search }); load(1); }, 350));

    function row(project, i) {
        const open = () => navigate('/team/' + project.id);
        const tasks = project.tasks || [];
        const reviews = tasks.filter(inReview).length;
        const owner = (project['requester.name'] || '').trim();
        return h('li', { class: 'team-card spot', style: { '--i': i }, tabindex: '0', role: 'link', 'aria-label': 'Open ' + project.project_name,
            onclick: open, onkeydown: e => { if (e.key === 'Enter') open(); } },
        h('div', { class: 'tc-row' },
            icon('project', 'project-ico'),
            h('span', { class: 'avatar sm' }, initials(owner || '?')),
            h('div', { class: 'tc-text' }, h('strong', {}, project.project_name), h('small', {}, owner)),
            h('div', { class: 'tc-side' }, project.brand ? h('span', { class: 'tag' }, project.brand) : null, statusPill(project.status)),
            icon('arrow', 'go')),
        tasks.length ? h('div', { class: 'tc-progress' }, segmentBar(tasks, { compact: true }),
            h('small', {}, tasks.filter(t => t.status === 'completed').length + '/' + tasks.length + ' tasks',
                latestDeadline(tasks) ? ' · due ' + formatDate(latestDeadline(tasks)) : '',
                reviews ? h('span', { class: 'pill danger xs' }, reviews + ' awaiting approval') : null)) : null);
    }

    async function load(target) {
        const mine = ++version;
        if (target === 1) list.feedback(...skeleton(5, 'row'));
        try {
            const params = new URLSearchParams({ page: target, limit: 15 });
            if (search) params.set('search', search);
            const result = await api('workspace/team-projects?' + params);
            if (mine !== version) return;
            records = target === 1 ? result.data : records.concat(result.data);
            if (records.length) list.show(records);
            else list.feedback(h('li', { class: 'empty-li' }, emptyState(search ? 'No matching projects' : 'No team projects yet', 'Projects from people in your divisions show up here.', 'team')));
            total.textContent = String(result.pagination?.total ?? '');
            pageNo = target;
            more.hidden = target >= (result.pagination?.total_pages || 1);
        } catch (error) {
            if (mine === version && !error.stale) list.feedback(h('li', { class: 'empty-li' }, emptyState('Could not load team projects', error.message, 'alert')));
        }
    }
    load(1);
    return () => { version++; list.destroy(); };
}
