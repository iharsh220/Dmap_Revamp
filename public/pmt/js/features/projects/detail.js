// Project detail: Tasks, Change, Details & Resources and Output (PMT review) tabs.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate, label, dueLabel, words } from '../../core/format.js';
import { segmented, skeleton, emptyState, toast, modal } from '../../core/ui.js';
import { navigate, setQuery } from '../../router.js';
import { segmentBar, statusPill, dateChip, latestDeadline, inReview } from './shared.js';
import { attachmentList } from './file-preview.js';

const tabNames = { tasks: 'Tasks', change: 'Change', details: 'Details & Resources', output: 'Output' };

/**
 * @param {'mine'|'team'} context  'team' is the read-only view opened from My Team:
 *        it opens on Details & Resources (as in the reference) and never shows review actions.
 */
export function renderProjectDetail(page, id, query, { context = 'mine' } = {}) {
    const team = context === 'team';
    const listPath = team ? '/team' : '/projects';
    let tab = tabNames[query.get('tab')] ? query.get('tab') : team ? 'details' : 'tasks';
    let data = null;
    let version = 0;
    const body = h('section', { class: 'detail-body' });
    const head = h('header', { class: 'detail-head' },
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Back', onclick: () => navigate(listPath) }, icon('back')),
        h('div', { class: 'detail-title' }, h('span', { class: 'sk sk-title' })));
    const summary = h('div', { class: 'detail-summary' });
    const tabsHost = h('div', { class: 'detail-tabs' });
    page.classList.add('detail-page');
    page.append(head, summary, tabsHost, body);
    body.append(h('ul', { class: 'card-list' }, skeleton(4, 'row')));

    async function load() {
        const mine = ++version;
        try {
            const result = await api('workspace/projects/' + encodeURIComponent(id));
            if (mine !== version) return;
            data = result.data;
            drawHead();
            drawTabs();
            draw();
        } catch (error) {
            if (mine !== version || error.stale) return;
            body.replaceChildren(emptyState('Could not open this project', error.message, 'alert'),
                h('button', { type: 'button', class: 'btn ghost', onclick: load }, 'Try again'));
        }
    }

    function reviewItems() {
        const shared = item => inReview(item) || item.submission_id;
        const tasks = data.tasks.filter(shared).map(t => ({ ...t, kind: 'task' }));
        const changes = data.changes.filter(shared).map(c => ({ ...c, kind: 'change', name: 'Change ' + (c.version || '') + ' · ' + (c.task_name || 'Task') }));
        return [...tasks, ...changes].sort((a, b) => Number(inReview(b)) - Number(inReview(a)));
    }

    function drawHead() {
        document.title = data.project_name + ' · DMap';
        const canReview = data.own && !team;
        head.querySelector('.detail-title').replaceChildren(h('span', { class: 'title-icon' }, icon(team ? 'team' : 'sparkle')),
            h('div', { class: 'title-stack' }, h('h1', {}, data.project_name),
                h('small', {}, ['Requested by ' + (data.requester.name || 'a teammate'), data.requester.divisions.join(', '), data.brand].filter(Boolean).join(' · '))),
            statusPill(data.status),
            team && data.own ? h('a', { class: 'btn ghost sm-btn', href: '#/projects/' + data.id }, 'Open as owner', icon('arrow'))
                : !canReview ? h('span', { class: 'pill muted view-only' }, icon('eye'), 'View only') : '');
        const done = data.tasks.filter(t => t.status === 'completed').length;
        const total = data.tasks.length;
        const pct = total ? Math.round(done / total * 100) : 0;
        const pending = reviewItems().filter(inReview).length;
        const ring = h('div', { class: 'ring', style: { '--p': pct }, role: 'img', 'aria-label': pct + '% of tasks complete' }, h('strong', {}, pct + '%'));
        summary.replaceChildren(
            h('div', { class: 'stat spot ring-stat' }, ring, h('div', {}, h('small', {}, 'Progress'), h('strong', {}, done + ' of ' + total + ' tasks'))),
            h('div', { class: 'stat' }, h('small', {}, 'Deadline'), h('strong', {}, formatDate(latestDeadline(data.tasks)) || (data.status === 'pending' ? 'Acceptance pending' : 'Not set'))),
            h('div', { class: 'stat' + (pending ? ' alert' : '') }, h('small', {}, team ? 'Awaiting client review' : 'Awaiting your review'), h('strong', {}, String(pending))),
            h('div', { class: 'stat' }, h('small', {}, 'Request type'), h('strong', {}, data.request_type || '—')),
            total ? h('div', { class: 'stat wide' }, segmentBar(data.tasks, { compact: true })) : '');
    }

    function drawTabs() {
        const pending = reviewItems().some(inReview);
        tabsHost.replaceChildren(segmented(Object.entries(tabNames).map(([key, text]) => [key, text, key === 'output' && pending ? 'Needs review' : null]), tab, value => {
            tab = value;
            setQuery({ tab: value === (team ? 'details' : 'tasks') ? null : value });
            draw();
        }, 'Project sections'));
    }

    function draw() {
        const view = { tasks: drawTasks, change: drawChanges, details: drawDetails, output: drawOutput }[tab]();
        view.classList.add('tab-panel');
        body.replaceChildren(view);
    }

    function drawTasks() {
        if (!data.tasks.length) return emptyState(data.status === 'pending' ? 'Waiting for manager acceptance' : 'No tasks yet', 'Tasks appear here once the creative manager plans the work.', 'clock');
        return h('ul', { class: 'card-list' }, data.tasks.map((task, i) => {
            const due = dueLabel(task);
            const row = h('li', { class: 'task-row spot', style: { '--i': i }, dataset: { state: task.status } },
                h('button', { type: 'button', class: 'task-main', 'aria-expanded': 'false', onclick: () => {
                    const open = row.classList.toggle('open');
                    row.querySelector('.task-main').setAttribute('aria-expanded', String(open));
                } },
                h('span', { class: 'task-ico' }, icon('sparkle')),
                h('span', { class: 'task-text' }, h('strong', {}, task.name, h('span', { class: 'state-dot', title: label(task.status) })), h('small', {}, task.category || 'Task')),
                h('span', { class: 'task-due' }, dateChip(task.deadline), h('small', { class: 'tone-' + due.tone }, due.text))),
                h('div', { class: 'task-more' }, h('div', {},
                    h('dl', { class: 'kv' }, h('dt', {}, 'Status'), h('dd', {}, label(task.status)), h('dt', {}, 'Review'), h('dd', {}, label(task.review_stage || 'not started'))),
                    task.description ? h('p', { class: 'prose' }, task.description) : null)));
            return row;
        }));
    }

    function drawChanges() {
        if (!data.changes.length) return emptyState('No issues yet!', 'Change requests you raise from Output appear here.', 'checkCircle');
        return h('ul', { class: 'card-list' }, data.changes.map((change, i) => h('li', { class: 'change-card spot', style: { '--i': i } },
            h('div', { class: 'cc-head' }, h('strong', {}, (change.version ? change.version + ' · ' : '') + (change.task_name || 'Task')), statusPill(change.status || 'pending')),
            h('p', { class: 'prose' }, change.description || 'No description'),
            (change.reference_files || []).length ? attachmentList(change.reference_files, id) : null,
            h('div', { class: 'cc-meta' }, change.category && h('span', {}, change.category), change.requester && h('span', {}, 'Raised by ' + change.requester),
                h('span', {}, formatDate(change.created_at)), change.review_stage && h('span', { class: 'pill muted xs' }, label(change.review_stage))))));
    }

    function accordion(title, open, ...content) {
        const panel = h('details', { class: 'accordion', open }, h('summary', {}, h('span', {}, title), icon('chevron')), h('div', { class: 'acc-body' }, content));
        return panel;
    }

    function kv(name, value, extra) {
        if (value == null || value === '' || (Array.isArray(value) && !value.length)) return null;
        return h('div', { class: 'kv-row' }, h('dt', {}, name), h('dd', {}, Array.isArray(value) ? h('div', { class: 'tags' }, value.map(v => h('span', { class: 'tag' }, v))) : value), extra);
    }

    function drawDetails() {
        const brief = data.brief || {};
        const priority = h('span', { class: 'pill prio-' + data.priority }, label(data.priority));
        return h('div', { class: 'details-grid' },
            accordion('PMT details', false, h('dl', { class: 'kv-list' },
                kv('Client name', data.requester.name), kv('Division', data.requester.divisions.join(', ')), kv('Email address', data.requester.email),
                kv('Creative managers', data.managers.join(', ')))),
            accordion('Project details', true, h('dl', { class: 'kv-list' },
                kv('Priority', priority), kv('Requested on', formatDate(data.requested_at)),
                kv('Deadline', formatDate(latestDeadline(data.tasks)) || 'Project acceptance pending'),
                kv('Request type', data.request_type), kv('Project type', data.project_type), kv('Brand', data.brand),
                kv('Description', h('p', { class: 'prose' }, data.description)), kv('Output devices', brief.output_devices),
                kv('Target audience', brief.target_audience), kv('Remarks', data.remarks))),
            accordion('Resources', true, data.files.length ? attachmentList(data.files, id)
                : h('p', { class: 'muted' }, data.own ? 'No attached files' : 'Attachments are visible to the requester only.')));
    }

    function drawOutput() {
        const items = reviewItems();
        if (!items.length) return emptyState('No output shared yet', 'When the manager shares finished work, you can approve it or request a change here.', 'inbox');
        return h('ul', { class: 'card-list' }, items.map((item, i) => {
            const pending = inReview(item);
            const approved = item.review_stage === 'final_approved';
            const actions = pending && data.own && !team ? h('div', { class: 'oc-actions' },
                h('button', { type: 'button', class: 'btn soft-warn', onclick: () => requestChange(item) }, 'Request Change'),
                h('button', { type: 'button', class: 'btn primary', onclick: () => approve(item) }, icon('check'), 'Approve')) : null;
            return h('li', { class: 'output-card spot' + (pending ? ' pending' : ''), style: { '--i': i } },
                h('div', { class: 'oc-head' },
                    h('div', {}, h('h3', {}, h('span', { class: 'task-ico' }, icon('sparkle')), item.name, item.version ? h('span', { class: 'ver' }, item.version) : null,
                        pending ? h('span', { class: 'badge-warn', title: 'Awaiting your review' }, '!') : null),
                    h('small', {}, item.category || '')),
                    dateChip(item.shared_at || item.updated_at)),
                ...(item.links || []).map(url => h('a', { class: 'out-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('link'), h('span', {}, url))),
                (item.files || []).length ? attachmentList(item.files, id) : null,
                item.notes ? h('p', { class: 'prose muted' }, item.notes) : null,
                actions || h('div', { class: 'oc-state' }, approved ? h('span', { class: 'pill ok' }, icon('checkCircle'), 'Approved')
                    : pending ? h('span', { class: 'pill warn' }, icon('clock'), 'Awaiting requester review')
                    : h('span', { class: 'pill muted' }, label(item.review_stage || 'shared'))));
        }));
    }

    async function review(item, decision, reason, close, button) {
        button.disabled = true;
        button.classList.add('loading');
        try {
            await api('workspace/projects/' + encodeURIComponent(id) + '/review', { method: 'POST', body: { kind: item.kind, item_id: String(item.id), decision, reason: reason || undefined } });
            close();
            toast(decision === 'approve' ? 'Output approved.' : 'Change requested. The team has been notified.', 'success');
            await load();
        } catch (error) {
            toast(error.message, 'error');
            button.disabled = false;
            button.classList.remove('loading');
        }
    }

    function approve(item) {
        const { footer } = modal({ title: 'Approve this output?', body: h('div', {}, h('p', {}, item.name + (item.version ? ' · ' + item.version : '')), h('p', { class: 'muted' }, 'Approving marks this work as final.')),
            actions: [{ label: 'Cancel' }, { label: 'Approve', class: 'btn primary', onClick: close => review(item, 'approve', null, close, footer.lastChild) }] });
    }

    function requestChange(item) {
        const text = h('textarea', { rows: 5, maxlength: 4000, placeholder: 'Describe what needs to change…' });
        const count = h('small', { class: 'hint' }, '0 words · minimum 3');
        text.addEventListener('input', () => { count.textContent = words(text.value) + ' words · minimum 3'; });
        const { footer } = modal({ title: 'Request a change', body: h('div', { class: 'field' }, h('p', { class: 'muted' }, item.name), text, count),
            actions: [{ label: 'Cancel' }, { label: 'Send request', class: 'btn primary', onClick: close => {
                if (words(text.value) < 3) { text.focus(); toast('Describe the change in at least 3 words.', 'error'); return; }
                review(item, 'change', text.value.trim(), close, footer.lastChild);
            } }] });
        text.focus();
    }

    load();
    return () => { version++; document.title = 'DMap · PMT Workspace'; };
}
