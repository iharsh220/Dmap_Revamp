import { h } from './dom.js';

/** Render one presentation at a time so each record has a single set of controls. */
export function responsiveList({ columns, card, row, label, cardClass = 'card-list' }) {
    const element = h('div', { class: 'responsive-results' });
    const wide = matchMedia('(min-width: 700px)');
    let records = null;

    function draw() {
        if (!records) return;
        if (wide.matches) {
            element.replaceChildren(h('div', { class: 'table-surface' },
                h('table', { class: 'data-table', 'aria-label': label },
                    h('thead', {}, h('tr', {}, columns.map(title => h('th', { scope: 'col' }, title)))),
                    h('tbody', {}, records.flatMap(row)))));
        } else {
            element.replaceChildren(h('ul', { class: cardClass }, records.map(card)));
        }
    }

    wide.addEventListener('change', draw);
    return {
        element,
        show(items) { records = items; draw(); },
        feedback(...items) {
            records = null;
            element.replaceChildren(h('ul', { class: cardClass }, items));
        },
        destroy() { wide.removeEventListener('change', draw); }
    };
}
