// ⌘K command palette: jump to pages, run actions and search your projects from anywhere.
import { h, icon } from './dom.js';
import { api } from './api.js';
import { debounce } from './format.js';

let open = null;

export function initPalette({ commands, onOpenProject }) {
    document.addEventListener('keydown', event => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            if (document.getElementById('app')?.hidden) return;
            event.preventDefault();
            open ? open.close() : show(commands, onOpenProject);
        }
    });
    return () => show(commands, onOpenProject);
}

function show(commands, onOpenProject) {
    if (open) return;
    const input = h('input', { type: 'search', placeholder: 'Search projects or type a command…', 'aria-label': 'Search', autocomplete: 'off' });
    const list = h('ul', { class: 'kbar-list', role: 'listbox' });
    const dialog = h('dialog', { class: 'kbar', 'aria-label': 'Command palette' },
        h('div', { class: 'kbar-input' }, icon('search'), input, h('kbd', {}, 'Esc')), list,
        h('footer', { class: 'kbar-foot' }, h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), ' navigate'), h('span', {}, h('kbd', {}, '↵'), ' open')));
    let items = [];
    let index = 0;
    let version = 0;

    const close = () => {
        if (!open) return;
        window.removeEventListener('hashchange', close);
        dialog.classList.add('closing');
        setTimeout(() => { dialog.close(); dialog.remove(); }, 160);
        open = null;
    };
    open = { close };

    function render(projects = [], loading = false) {
        const q = input.value.trim().toLowerCase();
        const cmds = commands.filter(c => !q || c.label.toLowerCase().includes(q) || c.keywords?.includes(q));
        items = [
            ...cmds.map(c => ({ ...c, group: 'Go to' })),
            ...projects.map(p => ({ label: p.project_name, hint: [p.brand, (p.status || '').replaceAll('_', ' ')].filter(Boolean).join(' · '), icon: 'sparkle', group: 'Projects', run: () => onOpenProject(p.id) }))
        ];
        index = Math.min(index, Math.max(0, items.length - 1));
        let lastGroup = '';
        const nodes = [];
        items.forEach((item, i) => {
            if (item.group !== lastGroup) { nodes.push(h('li', { class: 'kbar-group', role: 'presentation' }, item.group)); lastGroup = item.group; }
            nodes.push(h('li', { role: 'option', class: 'kbar-item', 'aria-selected': String(i === index), dataset: { i },
                onclick: () => { close(); item.run(); }, onpointermove: () => select(i) },
            h('span', { class: 'kbar-ico' }, icon(item.icon || 'arrow')), h('span', { class: 'kbar-label' }, item.label),
            item.hint ? h('small', {}, item.hint) : null, item.shortcut ? h('kbd', {}, item.shortcut) : null));
        });
        if (loading) nodes.push(h('li', { class: 'kbar-group', role: 'presentation' }, 'Searching projects…'));
        if (!nodes.length) nodes.push(h('li', { class: 'kbar-empty' }, 'No matches'));
        list.replaceChildren(...nodes);
    }

    function select(i) {
        index = i;
        for (const el of list.querySelectorAll('[role=option]')) el.setAttribute('aria-selected', String(Number(el.dataset.i) === i));
        list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    }

    const search = debounce(async () => {
        const q = input.value.trim();
        const mine = ++version;
        if (q.length < 2) return render();
        render([], true);
        try {
            const result = await api('work-requests/my-requests?' + new URLSearchParams({ tab: 'all', search: q, limit: 8, page: 1 }), { background: true });
            if (mine === version) render(result.data);
        } catch { if (mine === version) render(); }
    }, 220);

    input.addEventListener('input', () => { index = 0; render(); search(); });
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); close(); return; }
        if (event.key === 'ArrowDown') { event.preventDefault(); select(Math.min(items.length - 1, index + 1)); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); select(Math.max(0, index - 1)); }
        else if (event.key === 'Enter' && items[index]) { event.preventDefault(); const item = items[index]; close(); item.run(); }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    window.addEventListener('hashchange', close);
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
    document.body.append(dialog);
    dialog.showModal();
    render();
    input.focus();
}
