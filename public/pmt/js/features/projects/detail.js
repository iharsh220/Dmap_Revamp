// Project detail: Tasks, Change, Details & Resources and Output (PMT review) tabs.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate, label, dueLabel, words, bytes } from '../../core/format.js';
import { segmented, skeleton, emptyState, toast, modal } from '../../core/ui.js';
import { navigate, setQuery } from '../../router.js';
import { statusPill, latestDeadline, inReview } from './shared.js';
import { dataTable } from '../../core/responsive-list.js';
import { attachmentList, attachmentPreview } from './file-preview.js';

const reviewFirst = items => [...items].sort((a, b) => Number(inReview(b)) - Number(inReview(a)));
const outputId = (kind, item) => 'output-detail-' + kind + '-' + item.id;

const tabNames = { tasks: 'Tasks', change: 'Change', details: 'Details & Resources', output: 'Output' };

/**
 * @param {'mine'|'team'} context  'team' is the read-only view opened from My Team:
 *        it opens on Details & Resources (as in the reference) and never shows review actions.
 */
export function renderProjectDetail(page, id, query, { context = 'mine' } = {}) {
    const team = context === 'team';
    const listPath = team ? '/team' : '/projects';
    let tab = tabNames[query.get('tab')] ? query.get('tab') : team ? 'details' : 'tasks';
    let selectedOutput = null;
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
        return reviewFirst([...tasks, ...changes]);
    }

    function canReview() {
        return !team && (data.can_review ?? data.own);
    }

    function drawHead() {
        document.title = data.project_name + ' · DMap';
        head.querySelector('.detail-title').replaceChildren(h('span', { class: 'title-icon' }, icon('project', 'project-ico')),
            h('div', { class: 'title-stack' }, h('h1', {}, data.project_name),
                h('small', {}, ['Requested by ' + (data.requester.name || 'a teammate'), data.requester.divisions.join(', '), data.brand].filter(Boolean).join(' · '))),
            statusPill(data.status),
            team && data.own ? h('a', { class: 'btn ghost sm-btn', href: '#/projects/' + data.id }, 'Open as owner', icon('arrow'))
                : !canReview() ? h('span', { class: 'pill muted view-only' }, icon('eye'), 'View only')
                : !data.own ? h('span', { class: 'pill info' }, 'Stand-in reviewer') : '');
        const done = data.tasks.filter(t => t.status === 'completed').length;
        const total = data.tasks.length;
        const pending = reviewItems().filter(inReview).length;
        summary.replaceChildren(
            h('div', { class: 'stat' }, h('small', {}, 'Progress'), h('strong', {}, done + ' of ' + total + ' tasks')),
            h('div', { class: 'stat' }, h('small', {}, 'Deadline'), h('strong', {}, formatDate(latestDeadline(data.tasks)) || (data.status === 'pending' ? 'Acceptance pending' : 'Not set'))),
            h('div', { class: 'stat' + (pending ? ' alert' : '') }, h('small', {}, !canReview() ? 'Awaiting client review' : 'Awaiting your review'), h('strong', {}, String(pending))),
            h('div', { class: 'stat' }, h('small', {}, 'Request type'), h('strong', {}, data.request_type || '—')));
    }

    function drawTabs() {
        const pending = {
            tasks: data.tasks.some(inReview),
            change: data.changes.some(inReview),
            output: reviewItems().some(inReview)
        };
        tabsHost.replaceChildren(segmented(Object.entries(tabNames).map(([key, text]) => [key, text, pending[key] ? 'Needs review' : null]), tab, value => {
            tab = value;
            if (tab !== 'output') selectedOutput = null;
            setQuery({ tab: value === (team ? 'details' : 'tasks') ? null : value });
            draw();
        }, 'Project sections'));
    }

    function reviewStatus(item, kind) {
        if (!inReview(item)) return statusPill(item.status || 'pending');
        if (!canReview()) return h('span', { class: 'pill warn' }, 'Needs review');
        return h('button', {
            type: 'button', class: 'pill danger review-output-button',
            'aria-label': 'Review output for ' + (item.name || item.task_name || 'change request'),
            onclick: () => {
                selectedOutput = outputId(kind, item);
                tabsHost.querySelector('[data-value="output"]').click();
                body.querySelector('[aria-controls="' + CSS.escape(selectedOutput) + '"]')?.focus();
            }
        }, 'Review output');
    }

    function draw() {
        const view = { tasks: drawTasks, change: drawChanges, details: drawDetails, output: drawOutput }[tab]();
        view.classList.add('tab-panel');
        body.replaceChildren(view);
    }

    function row(...cells) {
        return h('tr', {}, cells.map(content => h('td', {}, content ?? '—')));
    }

    function itemName(iconName, iconClass, title, subtitle) {
        return h('div', { class: 'table-project' }, icon(iconName, iconClass),
            h('div', {}, h('strong', {}, title), subtitle ? h('small', {}, subtitle) : null));
    }

    function detailTable(title, columns, rows, className = '') {
        const table = dataTable(title, columns, rows);
        table.classList.add('project-detail-table');
        if (className) table.classList.add(className);
        return table;
    }

    function expandableRow(detailId, name, cells, content, { pending = false, open = false } = {}) {
        const details = h('tr', { id: detailId, class: 'detail-table-drawer', hidden: !open },
            h('td', { colspan: cells.length + 1 }, content));
        const toggle = h('button', {
            type: 'button', class: 'detail-table-toggle', 'aria-expanded': String(open), 'aria-controls': detailId,
            onclick: event => {
                details.hidden = !details.hidden;
                event.currentTarget.setAttribute('aria-expanded', String(!details.hidden));
            }
        }, name, icon('chevron', 'detail-table-chevron'));
        const main = row(toggle, ...cells);
        main.classList.toggle('project-needs-review', pending);
        return [main, details];
    }

    function drawerFields(fields) {
        return h('dl', {}, fields.filter(([, value]) => value).flatMap(([name, value]) => [
            h('dt', {}, name), h('dd', {}, value)
        ]));
    }

    function drawTasks() {
        if (!data.tasks.length) return emptyState(data.status === 'pending' ? 'Waiting for manager acceptance' : 'No tasks yet', 'Tasks appear here once the creative manager plans the work.', 'clock');
        return detailTable('Tasks', ['Task', 'Status', 'Deadline'], reviewFirst(data.tasks).flatMap((task, index) => {
            const due = dueLabel(task);
            const deadline = formatDate(task.deadline);
            return expandableRow('task-detail-' + index,
                itemName('task', 'task-ico', task.name, task.category),
                [reviewStatus(task, 'task'), deadline ? h('div', { class: 'task-table-deadline' }, h('strong', {}, deadline),
                    task.status === 'completed' ? null : h('small', { class: 'tone-' + due.tone }, due.text)) : 'No deadline'],
                drawerFields([['Review', label(task.review_stage || 'not started')], ['Description', task.description]]), { pending: inReview(task) });
        }), 'task-table-surface');
    }

    function drawChanges() {
        if (!data.changes.length) return emptyState('No change requests yet', 'Change requests you raise from Output appear here.', 'checkCircle');
        return detailTable('Change requests', ['Change', 'Status', 'Created on'], reviewFirst(data.changes).flatMap((change, index) =>
            expandableRow('change-detail-' + index,
                itemName('edit', 'change-ico', change.task_name || 'Task',
                    [change.version ? 'Change ' + change.version : 'Change request', change.category].filter(Boolean).join(' · ')),
                [reviewStatus(change, 'change'), formatDate(change.created_at) || null],
                drawerFields([
                    ['Review', change.review_stage ? label(change.review_stage) : null],
                    ['Raised by', change.requester],
                    ['Description', change.description || 'No description'],
                    ['Files', change.reference_files?.length ? attachmentList(change.reference_files, id) : null]
                ]), { pending: inReview(change) })));
    }

    function fieldTable(title, fields) {
        return h('section', { class: 'detail-table-group' }, h('h2', {}, title),
            detailTable(title, ['Field', 'Value'], fields.map(([name, value]) => h('tr', {},
                h('th', { scope: 'row' }, name),
                h('td', {}, Array.isArray(value) ? value.join(', ') || '—' : value || '—'))), 'detail-field-table'));
    }

    function drawDetails() {
        const brief = data.brief || {};
        const priority = data.priority ? h('span', { class: 'pill prio-' + data.priority }, label(data.priority)) : null;
        return h('div', { class: 'details-grid' },
            fieldTable('PMT details', [
                ['Client name', data.requester.name], ['Division', data.requester.divisions],
                ['Email address', data.requester.email], ['Creative managers', data.managers]
            ]),
            fieldTable('Project details', [
                ['Priority', priority], ['Requested on', formatDate(data.requested_at)],
                ['Requested delivery date', formatDate(data.requested_delivery_date)],
                ['Deadline', formatDate(latestDeadline(data.tasks)) || 'Project acceptance pending'],
                ['Request type', data.request_type], ['Project type', data.project_type], ['Brand', data.brand],
                ['Description', data.description], ['Output devices', brief.output_devices],
                ['Target audience', brief.target_audience], ['Remarks', data.remarks]
            ]),
            h('section', { class: 'detail-table-group' }, h('h2', {}, 'Resources'),
                data.files.length ? detailTable('Resources', ['File', 'Size', 'Preview'], data.files.map(file =>
                    row(itemName('file', 'project-ico', file.name), bytes(file.size) || null, attachmentPreview(file, id))), 'detail-resources-table')
                    : h('p', { class: 'muted' }, data.own ? 'No attached files' : 'Attachments are visible to the requester only.')));
    }

    function drawOutput() {
        const items = reviewItems();
        if (!items.length) return emptyState('No output shared yet', 'When the manager shares finished work, you can approve it or request a change here.', 'inbox');
        const table = detailTable('Shared output', ['Output', 'Review', 'Shared on'], items.flatMap(item => {
            const pending = inReview(item);
            const change = item.kind === 'change';
            const actions = pending && canReview() ? h('div', { class: 'table-actions output-actions' },
                h('button', { type: 'button', class: 'btn soft-warn', onclick: () => requestChange(item) }, 'Request Change'),
                h('button', { type: 'button', class: 'btn primary', onclick: () => approve(item) }, icon('check'), 'Approve')) : null;
            const state = item.review_stage === 'final_approved' ? h('span', { class: 'pill ok' }, icon('checkCircle'), 'Approved')
                : pending ? h('span', { class: 'pill warn' }, icon('clock'), 'Needs review')
                : h('span', { class: 'pill muted' }, label(item.review_stage || 'shared'));
            const content = [
                ...(item.links || []).map(url => h('a', { class: 'out-link', href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('link'), h('span', {}, url))),
                (item.files || []).length ? attachmentList(item.files, id) : null,
                item.notes ? h('p', { class: 'prose' }, item.notes) : null
            ].filter(Boolean);
            const detailId = outputId(item.kind, item);
            return expandableRow(detailId,
                itemName(change ? 'edit' : 'task', change ? 'change-ico' : 'task-ico', change ? item.task_name || 'Task' : item.name,
                    [change ? 'Change output' : 'Task output', item.category, item.version].filter(Boolean).join(' · ')),
                [state, formatDate(item.shared_at || item.updated_at) || null],
                h('div', { class: 'output-content' }, content.length ? content : h('p', { class: 'muted' }, 'No files, links or notes shared.'), actions),
                { pending, open: selectedOutput === detailId });
        }));
        const pendingCount = items.filter(inReview).length;
        if (!pendingCount || !canReview()) return table;
        return h('div', { class: 'details-grid' },
            h('div', { class: 'output-toolbar' },
                h('button', { type: 'button', class: 'btn primary', onclick: () => approveAll(pendingCount) }, icon('check'), 'Approve all')),
            table);
    }

    async function submitReview({ path = '', body, loadingText, successText }, close, button) {
        button.disabled = true;
        button.classList.add('loading');
        try {
            const { data: result } = await api('workspace/projects/' + encodeURIComponent(id) + '/review' + path,
                { method: 'POST', loadingText, body });
            close();
            toast(result.project_completed ? 'All work approved. Project completed.' : successText(result), 'success');
            await load();
        } catch (error) {
            toast(error.message, 'error');
            button.disabled = false;
            button.classList.remove('loading');
            if (error.status === 409) {
                close();
                await load();
            }
        }
    }

    function review(item, decision, reason, close, button) {
        return submitReview({
            body: { kind: item.kind, item_id: String(item.id), decision, reason: reason || undefined },
            loadingText: decision === 'approve' ? 'Approving output…' : 'Sending change request…',
            successText: () => decision === 'approve' ? 'Output approved.' : 'Change requested.'
        }, close, button);
    }

    function approveAll(count) {
        const { footer } = modal({
            title: 'Approve all pending output?',
            body: h('p', {}, 'Approve all ' + count + ' items awaiting your review. The project will complete once all tasks and changes are approved.'),
            actions: [{ label: 'Cancel' }, { label: 'Approve all', class: 'btn primary', onClick: close => submitReview({
                path: '/approve-all',
                loadingText: 'Approving all pending output…',
                successText: result => result.approved_count + ' ' + (result.approved_count === 1 ? 'item' : 'items') + ' approved. The project still has work awaiting final approval.'
            }, close, footer.lastChild) }]
        });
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
