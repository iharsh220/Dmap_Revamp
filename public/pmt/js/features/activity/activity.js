// Activity: division activities with Active / Archive tabs, create and edit in a side sheet.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { formatDate, debounce } from '../../core/format.js';
import { segmented, skeleton, emptyState, toast, modal } from '../../core/ui.js';
import { responsiveList } from '../../core/responsive-list.js';
import { setQuery } from '../../router.js';

const audiences = ['MR', 'AM', 'RM', 'ZM', 'HO', 'ALL'];
let divisionCache = null;

export function renderActivity(page, query) {
    let tab = query.get('tab') === 'archive' ? 'archive' : 'active';
    let search = query.get('q') || '';
    let version = 0;
    let pageNo = 1;
    const list = responsiveList({ label: 'Activities', columns: ['Activity', 'Audience', 'Start date', 'End date', 'Status', 'Actions'], card, row });
    let records = [];
    const more = h('button', { type: 'button', class: 'btn ghost block', hidden: true, onclick: () => load(pageNo + 1) }, 'Load more');
    const tabs = segmented([['active', 'Active', null, null], ['archive', 'Archive', null, null]], tab,
        value => { tab = value; setQuery({ tab: value === 'active' ? null : value }); load(1); }, 'Activity status');
    const input = h('input', { type: 'search', placeholder: 'Search for an activity', value: search, maxlength: 100, 'aria-label': 'Search activities' });
    page.append(
        h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Activity'), h('p', {}, 'Activities shared with your divisions.'))),
        h('label', { class: 'search' }, icon('search'), input),
        h('div', { class: 'toolbar' }, tabs),
        list.element, more,
        h('button', { type: 'button', class: 'fab', onclick: () => openSheet() }, icon('plus'), h('span', {}, 'New')));
    input.addEventListener('input', debounce(() => { search = input.value.trim(); setQuery({ q: search }); load(1); }, 350));

    function linkRow(text, url) {
        return url && /^https?:\/\//i.test(url) ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, icon('link'), text) : null;
    }

    function card(activity, i) {
        const menu = h('div', { class: 'menu right', role: 'menu', hidden: true },
            h('button', { type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; openSheet(activity); } }, icon('edit'), 'Edit'),
            h('button', { type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; toggleArchive(activity); } },
                icon(activity.active ? 'archive' : 'restore'), activity.active ? 'Move to archive' : 'Restore'));
        const kebab = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Activity actions', 'aria-haspopup': 'menu',
            onclick: e => { e.stopPropagation(); document.querySelectorAll('.activity-card .menu').forEach(m => { if (m !== menu) m.hidden = true; }); menu.hidden = !menu.hidden; } }, icon('kebab'));
        const days = activity.ends_on ? Math.round((Date.parse(activity.ends_on + 'T00:00:00Z') - Date.now()) / 86400000) : null;
        return h('li', { class: 'activity-card spot', style: { '--i': i } },
            h('header', {}, h('span', { class: 'title-icon' }, icon('activity')), h('h3', {}, activity.name),
                h('span', { class: 'pill ' + (activity.active ? 'ok' : 'muted') }, activity.active ? 'Active' : 'Archived'),
                h('div', { class: 'menu-wrap push' }, kebab, menu)),
            h('div', { class: 'ac-dates' },
                h('div', {}, h('small', {}, 'Start date'), h('span', { class: 'date-chip' }, formatDate(activity.starts_on) || '—')),
                h('div', { class: 'ac-track', 'aria-hidden': 'true' }, h('span', {})),
                h('div', { class: 'end' }, h('small', {}, 'End date'), h('span', { class: 'date-chip' }, formatDate(activity.ends_on) || '—'))),
            activity.active && days !== null && days >= 0 ? h('p', { class: 'ac-countdown' }, days === 0 ? 'Ends today' : days + (days === 1 ? ' day' : ' days') + ' remaining') : null,
            h('dl', { class: 'kv-list' },
                h('div', { class: 'kv-row' }, h('dt', {}, 'Visible to'), h('dd', {}, h('span', { class: 'tag' }, activity.audience))),
                activity.description ? h('div', { class: 'kv-row' }, h('dt', {}, 'Description'), h('dd', {}, activity.description)) : null,
                activity.remarks ? h('div', { class: 'kv-row' }, h('dt', {}, 'Comment'), h('dd', {}, activity.remarks)) : null),
            h('footer', { class: 'ac-links' }, linkRow('Activity Link', activity.activity_url), linkRow('Data Link', activity.data_url)));
    }

    function row(activity) {
        const name = h('details', { class: 'table-activity' }, h('summary', {}, activity.name),
            activity.description ? h('p', {}, activity.description) : null,
            activity.remarks ? h('p', {}, activity.remarks) : null,
            h('div', { class: 'ac-links' }, linkRow('Activity Link', activity.activity_url), linkRow('Data Link', activity.data_url)));
        return h('tr', {},
            h('td', {}, name), h('td', {}, activity.audience || '—'),
            h('td', {}, formatDate(activity.starts_on) || '—'), h('td', {}, formatDate(activity.ends_on) || '—'),
            h('td', {}, h('span', { class: 'pill ' + (activity.active ? 'ok' : 'muted') }, activity.active ? 'Active' : 'Archived')),
            h('td', {}, h('div', { class: 'table-actions' },
                h('button', { type: 'button', class: 'btn ghost', onclick: () => openSheet(activity) }, 'Edit'),
                h('button', { type: 'button', class: 'btn ghost', onclick: () => toggleArchive(activity) }, activity.active ? 'Archive' : 'Restore'))));
    }

    async function load(target) {
        const mine = ++version;
        if (target === 1) list.feedback(...skeleton(2));
        try {
            const params = new URLSearchParams({ tab, page: target });
            if (search) params.set('search', search);
            const result = await api('workspace/activities?' + params);
            if (mine !== version) return;
            records = target === 1 ? result.data : records.concat(result.data);
            if (result.counts) { tabs.setCount('active', result.counts.active); tabs.setCount('archive', result.counts.archive); }
            const emptyText = search ? ['No activities found', 'Try a different activity name.']
                : tab === 'active' ? ['No activities found', 'No active activities. Create one with the New button.'] : ['No activities found', 'No archived activities'];
            if (records.length) list.show(records);
            else list.feedback(h('li', { class: 'empty-li' }, emptyState(emptyText[0], emptyText[1], tab === 'active' ? 'activity' : 'archive')));
            pageNo = target;
            more.hidden = target >= (result.pagination?.total_pages || 1);
        } catch (error) {
            if (mine === version && !error.stale) list.feedback(h('li', { class: 'empty-li' }, emptyState('Could not load activities', error.message, 'alert')));
        }
    }

    async function toggleArchive(activity) {
        try {
            await api('workspace/activities/' + activity.id, { method: 'PATCH', body: { active: activity.active ? 0 : 1 } });
            toast(activity.active ? 'Activity archived.' : 'Activity restored.', 'success');
            load(1);
        } catch (error) { if (!error.stale) toast(error.message, 'error'); }
    }

    async function openSheet(existing = null) {
        if (!divisionCache) {
            try { divisionCache = (await api('workspace/profile')).data.division_options || []; } catch { divisionCache = []; }
        }
        const v = existing || {};
        const input = (name, props = {}) => h('input', { name, value: v[props.key || name] ?? '', ...props });
        const audience = h('div', { class: 'check-pills radio' }, audiences.map(a => h('label', { class: 'pill-check' },
            h('input', { type: 'radio', name: 'audience', value: a, checked: v.audience === a, required: true }), h('span', {}, a))));
        const status = h('div', { class: 'check-pills radio' }, [['1', 'Active'], ['0', 'Archive']].map(([value, text]) => h('label', { class: 'pill-check' },
            h('input', { type: 'radio', name: 'active', value, checked: String(v.active ?? 1) === value }), h('span', {}, text))));
        const division = divisionCache.length > 1 ? h('div', { class: 'select' }, h('select', { name: 'division_id' },
            divisionCache.map(d => h('option', { value: d.id, selected: d.id === v.division_id }, d.name))), icon('chevron')) : null;
        const f = (text, control, req = false) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, text, req ? h('em', { class: 'req' }, ' *') : null), control);
        const form = h('form', { class: 'sheet-form', novalidate: true },
            f('Activity name', input('name', { maxlength: 255, required: true, placeholder: 'E.g., Q4 Campaign Activity' }), true),
            h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Visible to', h('em', { class: 'req' }, ' *')), audience),
            division && f('Division', division, true),
            h('div', { class: 'two' }, f('Start date', input('starts_on', { type: 'date', required: true, value: v.starts_on || '' }), true),
                f('End date', input('ends_on', { type: 'date', required: true, value: v.ends_on || '' }), true)),
            f('Activity link', input('activity_url', { type: 'url', required: true, placeholder: 'https://example.com/activity' }), true),
            f('Data link', input('data_url', { type: 'url', placeholder: 'https://example.com/data' })),
            f('Description', h('textarea', { name: 'description', rows: 3, maxlength: 4000, placeholder: 'Activity description' }, v.description || '')),
            f('Comment', h('textarea', { name: 'remarks', rows: 2, maxlength: 4000, placeholder: 'Any comments' }, v.remarks || '')),
            h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Status'), status));
        const { close, footer, dialog } = modal({ title: existing ? 'Edit activity' : 'Create activity', body: form, className: 'sheet',
            actions: [{ label: 'Cancel' }, { label: existing ? 'Save changes' : 'Create Activity', class: 'btn primary', onClick: () => form.requestSubmit() }] });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(form));
            const problems = [];
            if (!values.name?.trim()) problems.push('activity name');
            if (!values.audience) problems.push('who can see it');
            if (!values.starts_on || !values.ends_on) problems.push('start and end dates');
            if (!/^https?:\/\//i.test(values.activity_url || '')) problems.push('a valid activity link');
            if (problems.length) return toast('Add ' + problems.join(', ') + '.', 'error');
            if (values.ends_on < values.starts_on) return toast('The end date must be on or after the start date.', 'error');
            for (const key of ['data_url', 'description', 'remarks']) if (!values[key]?.trim()) values[key] = existing ? '' : undefined;
            if (existing) for (const key of ['data_url', 'description', 'remarks']) if (values[key] === '') delete values[key];
            const button = footer.lastChild;
            button.disabled = true;
            button.classList.add('loading');
            try {
                await api('workspace/activities' + (existing ? '/' + existing.id : ''), { method: existing ? 'PATCH' : 'POST', body: values });
                close();
                toast(existing ? 'Activity updated.' : 'Activity created.', 'success');
                load(1);
            } catch (error) {
                if (!error.stale) toast(error.message, 'error');
                button.disabled = false;
                button.classList.remove('loading');
            }
        });
        dialog.querySelector('input')?.focus();
    }

    const closeMenus = () => document.querySelectorAll('.activity-card .menu').forEach(m => { m.hidden = true; });
    document.addEventListener('click', closeMenus);
    load(1);
    return () => { version++; list.destroy(); document.removeEventListener('click', closeMenus); };
}
