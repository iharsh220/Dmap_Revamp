import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { modal, toast } from '../../core/ui.js';

const dateTime = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata'
});
const sessionTime = value => value ? dateTime.format(new Date(value)) : 'Unavailable';

export function sessionSection(signal) {
    const list = h('ul', { class: 'session-list', 'aria-label': 'Signed-in devices' });
    const feedback = h('div', { class: 'session-feedback', role: 'status' });
    const section = h('section', { class: 'profile-section' }, h('h2', {}, icon('monitor'), 'Sign-in and security'),
        h('div', { class: 'profile-panel spot' },
            h('p', { class: 'muted' }, 'On a trusted device, you can use your browser’s password manager to save your sign-in.'),
            feedback, list));

    async function load() {
        feedback.textContent = 'Loading signed-in devices…';
        feedback.hidden = false;
        try {
            const { data } = await api('auth/sessions', { signal });
            if (signal.aborted) return;
            list.replaceChildren(...data.map(session => h('li', { class: 'session-card' },
                h('span', { class: 'session-icon' }, icon('monitor')),
                h('div', { class: 'session-summary' },
                    h('div', { class: 'session-title' }, h('strong', {}, session.device),
                        session.current ? h('span', { class: 'pill info' }, 'This device') : null),
                    h('div', { class: 'session-times muted' },
                        h('span', {}, 'Signed in ' + sessionTime(session.signed_in_at)),
                        h('span', {}, 'Last active ' + sessionTime(session.last_active_at)))),
                session.current ? null : h('button', { type: 'button', class: 'btn ghost session-remove',
                    'aria-label': 'Remove session for ' + session.device, onclick: () => remove(session) }, 'Remove session'))));
            feedback.textContent = data.length ? '' : 'No active sessions found.';
            feedback.hidden = data.length > 0;
        } catch (error) {
            if (signal.aborted || error.stale) return;
            feedback.replaceChildren(h('p', { class: 'error-text' }, error.message),
                h('button', { type: 'button', class: 'btn ghost', onclick: load }, 'Retry'));
        }
    }

    function remove(session) {
        const { footer } = modal({ title: 'Remove this session?',
            body: h('p', {}, session.device + ' will be signed out of DMap.'),
            actions: [{ label: 'Cancel' }, { label: 'Remove session', class: 'btn primary', onClick: async close => {
                const button = footer.lastChild;
                button.disabled = true;
                try {
                    await api('auth/sessions/' + encodeURIComponent(session.id), { method: 'DELETE', signal });
                    close();
                    toast('Device session removed.', 'success');
                    await load();
                } catch (error) {
                    if (!signal.aborted && !error.stale) {
                        toast(error.message, 'error');
                        if (error.status === 404) { close(); await load(); }
                    }
                } finally {
                    button.disabled = false;
                }
            } }] });
    }

    load();
    return section;
}
