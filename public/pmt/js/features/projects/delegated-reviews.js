import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate } from '../../core/format.js';

export function delegatedReviews(signal) {
    const list = h('ul', { class: 'delegated-list' });
    const message = h('p', { class: 'error-text', role: 'status', hidden: true });
    const more = h('button', { type: 'button', class: 'btn ghost', hidden: true, onclick: () => load(page + 1) }, 'Load more reviews');
    const section = h('section', { class: 'delegated-reviews spot', hidden: true },
        h('h2', {}, icon('alert'), 'Reviews assigned to you'), list, message, more);
    let page = 1;
    let items = [];
    let loading = false;

    async function load(target = 1, background = false) {
        if (signal.aborted || loading || (background && page > 1)) return;
        loading = true;
        more.disabled = true;
        try {
            const { data, total } = await api('workspace/delegated-reviews?' + new URLSearchParams({ page: target }), { background, signal });
            if (signal.aborted) return;
            items = target === 1 ? data : [...new Map([...items, ...data].map(item => [item.id, item])).values()];
            page = target;
            list.replaceChildren(...items.map(item => h('li', {},
                h('div', {}, h('strong', {}, item.project_name),
                    h('small', { class: 'muted' }, [item.requester_name ? 'For ' + item.requester_name : null,
                        item.ends_on ? 'Through ' + formatDate(item.ends_on) : null].filter(Boolean).join(' · ')),
                    item.note ? h('p', { class: 'prose' }, item.note) : null),
                h('a', { class: 'btn ghost', href: '#/projects/' + item.id + '?tab=output' }, 'Review output', icon('arrow')))));
            section.hidden = !items.length;
            message.hidden = true;
            more.hidden = target * 15 >= total;
        } catch (error) {
            if (!signal.aborted && !error.stale && (!background || items.length)) {
                message.textContent = 'Could not load assigned reviews. ' + error.message;
                message.hidden = false;
                section.hidden = false;
            }
        } finally {
            loading = false;
            more.disabled = false;
        }
    }
    return { section, load };
}
