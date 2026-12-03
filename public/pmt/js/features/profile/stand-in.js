import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate } from '../../core/format.js';
import { modal, toast } from '../../core/ui.js';

export function standInSection(signal) {
    const content = h('div', { class: 'profile-panel spot' });
    const section = h('section', { class: 'profile-section' },
        h('h2', {}, icon('calendar'), 'Away from work'), content);
    let schedule;
    let today;

    async function load() {
        content.replaceChildren(h('p', { class: 'muted' }, 'Loading your stand-in…'));
        try {
            const result = await api('workspace/profile/stand-in', { signal });
            ({ schedule, today } = result.data);
            draw();
        } catch (error) {
            if (signal.aborted || error.stale) return;
            content.replaceChildren(h('p', { class: 'error-text' }, error.message),
                h('button', { type: 'button', class: 'btn ghost', onclick: load }, 'Try again'));
        }
    }

    function draw() {
        content.replaceChildren(
            schedule ? h('div', { class: 'stand-in-summary' },
                h('strong', {}, schedule.delegate_name || 'Assigned colleague'),
                h('span', { class: 'pill info' }, schedule.starts_on <= today ? 'Active' : 'Scheduled'),
                h('p', { class: 'muted' }, formatDate(schedule.starts_on) + ' – ' + formatDate(schedule.ends_on)),
                schedule.note ? h('p', { class: 'prose' }, schedule.note) : null)
                : h('p', { class: 'muted' }, 'Choose a colleague from your division to review and approve your projects while you’re away.'),
            h('div', { class: 'profile-actions' },
                h('button', { type: 'button', class: 'btn primary', onclick: edit }, icon('calendar'), schedule ? 'Edit stand-in' : 'Set a stand-in'),
                schedule ? h('button', { type: 'button', class: 'btn ghost', onclick: end }, 'End delegation') : null));
    }

    async function edit(event) {
        const opener = event.currentTarget;
        opener.disabled = true;
        try {
            const { data: colleagues } = await api('workspace/profile/stand-in/options', { signal });
            if (!colleagues.length) { toast('No eligible PMT colleagues were found in your divisions.', 'error'); return; }
            const start = h('input', { type: 'date', required: true, min: today, value: schedule?.starts_on > today ? schedule.starts_on : today });
            const end = h('input', { type: 'date', required: true, min: start.value, value: schedule?.ends_on || '' });
            start.addEventListener('change', () => { end.min = start.value; });
            const delegate = h('select', { required: true }, h('option', { value: '' }, 'Select a colleague'),
                colleagues.map(person => h('option', { value: person.id, selected: person.id === schedule?.delegate_id },
                    person.name + (person.designation ? ' · ' + person.designation : ''))));
            const note = h('textarea', { maxlength: 1000, rows: 3 }, schedule?.note || '');
            const errorMessage = h('p', { class: 'error-text', role: 'alert', hidden: true });
            const field = (name, control) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, name), control);
            const { footer } = modal({ title: 'Set your stand-in', body: h('div', { class: 'stand-in-form' },
                h('p', { class: 'muted' }, 'Your stand-in will see pending reviews in Projects during these dates.'),
                field('First day away', start), field('Last day away', end), field('Stand-in reviewer', delegate),
                field('Note for your stand-in (optional)', note), errorMessage),
                actions: [{ label: 'Cancel' }, { label: 'Save stand-in', class: 'btn primary', onClick: async close => {
                    if (![start, end, delegate].every(input => input.reportValidity())) return;
                    const button = footer.lastChild;
                    button.disabled = true;
                    errorMessage.hidden = true;
                    try {
                        await api('workspace/profile/stand-in', { method: 'PUT', signal,
                            body: { starts_on: start.value, ends_on: end.value, delegate_id: delegate.value, note: note.value } });
                        close();
                        toast('Stand-in saved.', 'success');
                        await load();
                    } catch (error) {
                        if (!signal.aborted && !error.stale) {
                            errorMessage.textContent = error.message;
                            errorMessage.hidden = false;
                        }
                    } finally { button.disabled = false; }
                } }] });
        } catch (error) {
            if (!signal.aborted && !error.stale) toast(error.message, 'error');
        } finally { opener.disabled = false; }
    }

    function end() {
        const { footer } = modal({ title: 'End delegation?', body: h('p', {}, 'Your stand-in’s review access will end immediately.'),
            actions: [{ label: 'Cancel' }, { label: 'End delegation', class: 'btn primary', onClick: async close => {
                const button = footer.lastChild;
                button.disabled = true;
                try {
                    await api('workspace/profile/stand-in', { method: 'DELETE', signal });
                    close();
                    toast('Delegation ended.', 'success');
                    await load();
                } catch (error) {
                    if (!signal.aborted && !error.stale) toast(error.message, 'error');
                } finally { button.disabled = false; }
            } }] });
    }

    load();
    return section;
}
