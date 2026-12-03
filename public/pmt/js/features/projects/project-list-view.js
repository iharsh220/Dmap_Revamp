import { h, icon } from '../../core/dom.js';
import { responsiveList } from '../../core/responsive-list.js';
import { label, formatDate } from '../../core/format.js';
import { dateChip, latestDeadline, projectCallout, statusPill, inReview, needsPmtReview } from './shared.js';

export function taskList(tasks) {
    return h('ul', { class: 'card-tasks' }, tasks.map(task => h('li', { dataset: { state: task.status } },
        icon('task', 'task-ico'), h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', { class: 'ct-name' }, task.name),
        inReview(task) ? h('span', { class: 'pill danger xs' }, 'Needs approval') : h('small', {}, label(task.status)))));
}

export function projectListView({ card, kind = 'projects' }) {
    const team = kind === 'team';
    const closed = kind === 'completed';
    const columns = [
        'Project',
        ...(team ? ['Requester'] : []),
        'Status',
        ...(!closed ? ['Task progress'] : []),
        closed ? 'Requested on' : 'Deadline'
    ];
    const path = team ? '#/team/' : '#/projects/';

    function row(project) {
        const tasks = (project.tasks || []).filter(task => task.shared_with_pmt_at);
        const showTasks = !closed && project.status !== 'pending' && tasks.length;
        const details = showTasks ? h('tr', { class: 'table-drawer', hidden: true },
            h('td', { colspan: columns.length }, taskList(tasks))) : null;
        const expand = showTasks ? h('button', {
            type: 'button', class: 'expand-btn', 'aria-expanded': 'false',
            'aria-label': 'Show tasks for ' + project.project_name,
            onclick: event => {
                details.hidden = !details.hidden;
                event.currentTarget.setAttribute('aria-expanded', String(!details.hidden));
                event.currentTarget.setAttribute('aria-label', (details.hidden ? 'Show' : 'Hide') + ' tasks for ' + project.project_name);
                event.currentTarget.replaceChildren(icon(details.hidden ? 'plus' : 'minus'));
            }
        }, icon('plus')) : null;
        const identity = h('td', {}, h('div', { class: 'table-project' }, expand, icon('project', 'project-ico'),
            h('div', {},
                h('a', { class: 'table-link', href: path + project.id }, project.project_name),
                project.brand ? h('small', {}, project.brand) : null)));
        const completed = tasks.filter(task => task.status === 'completed').length;
        const progress = h('small', {}, showTasks ? completed + ' / ' + tasks.length + ' complete' : 'No tasks shared yet');
        const date = closed ? formatDate(project.requested_at) : dateChip(latestDeadline(tasks));
        const review = !closed && !team && needsPmtReview(project);
        const main = h('tr', { class: review ? 'project-needs-review' : null },
            identity, team ? h('td', {}, project['requester.name'] || '—') : null,
            h('td', {}, closed || team || (!review && !tasks.length && project.status !== 'pending')
                ? statusPill(project.status) : projectCallout({ ...project, tasks })),
            closed ? null : h('td', {}, progress),
            h('td', {}, date || '—'));
        return details ? [main, details] : main;
    }

    return responsiveList({ columns, card, row, label: team ? 'Team projects' : closed ? 'Completed projects' : 'Projects' });
}
