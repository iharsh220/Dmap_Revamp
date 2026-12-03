// Project building blocks shared by Projects, Team, Completed and detail views.
import { h, icon } from '../../core/dom.js';
import { formatDate, label, daysUntil } from '../../core/format.js';

export const inReview = task => task.review_stage === 'pm_review';
export const needsPmtReview = project => project.needs_pmt_review ?? (project.tasks || []).some(task => task.shared_with_pmt_at && inReview(task));

export function latestDeadline(tasks = []) {
    return tasks.map(task => task.deadline).filter(Boolean).sort().at(-1) || null;
}

/** Task segments: completed = filled, in progress = pulsing, others muted. */
export function segmentBar(tasks = [], { compact = false } = {}) {
    const bar = h('ol', { class: 'segments' + (compact ? ' compact' : ''), 'aria-label': tasks.filter(t => t.status === 'completed').length + ' of ' + tasks.length + ' tasks complete' });
    tasks.forEach((task, i) => {
        const state = task.status === 'completed' ? 'done' : task.status === 'in_progress' ? 'active' : 'waiting';
        bar.append(h('li', { dataset: { state }, style: { '--i': i }, title: (task.name || 'Task') + ' · ' + label(task.status) }));
    });
    return bar;
}

/** Status callout shown on project cards, matching the reference wording. */
export function projectCallout(project) {
    const tasks = project.tasks || [];
    if (project.status === 'pending') return h('span', { class: 'pill warn' }, icon('clock'), 'Awaiting manager acceptance');
    if (needsPmtReview(project)) return h('span', { class: 'pill danger' }, icon('alert'), 'Needs your review');
    if (project.status === 'completed') return h('span', { class: 'pill ok' }, icon('checkCircle'), 'Completed');
    if (project.status === 'cancelled' || project.status === 'rejected') return h('span', { class: 'pill muted' }, label(project.status));
    if (!tasks.length) return h('span', { class: 'pill info' }, 'Waiting for tasks');
    return h('span', { class: 'pill info' }, h('span', { class: 'live-dot' }), 'Project ongoing');
}

// Change requests use manager/artist sub-states; show them in plain words.
const statusNames = { m_pending: 'Waiting for manager', m_accepted: 'Accepted by manager', u_pending: 'Assigned to artist',
    u_accepted: 'Accepted by artist', on_hold: 'On hold' };

export function statusPill(status) {
    const tone = { completed: 'ok', pending: 'warn', m_pending: 'warn', u_pending: 'info', m_accepted: 'info', u_accepted: 'info',
        in_progress: 'info', accepted: 'info', assigned: 'info', cancelled: 'muted', rejected: 'danger', deferred: 'warn', on_hold: 'warn' }[status] || 'muted';
    return h('span', { class: 'pill ' + tone }, statusNames[status] || label(status));
}

export function dateChip(value, tone = '') {
    const text = formatDate(value);
    return text ? h('span', { class: 'date-chip ' + tone }, text) : null;
}

/** Client-side quick filters on a loaded page, mirroring the reference Filter menu. */
export const quickFilters = {
    all: ['All', () => true],
    upcoming: ['Upcoming', project => (project.tasks || []).some(task => {
        const days = daysUntil(task.deadline);
        return task.status !== 'completed' && days !== null && days >= 0 && days <= 7;
    })],
    active: ['In Progress', project => (project.tasks || []).some(task => task.status === 'in_progress')],
    review: ['Review Pending By Client', needsPmtReview]
};
