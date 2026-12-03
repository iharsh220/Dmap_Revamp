import { h, icon } from '../../core/dom.js';
import { api, onSignOut } from '../../core/api.js';
import { modal } from '../../core/ui.js';
import { bytes } from '../../core/format.js';

const types = {
    pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', webp: 'image/webp'
};
let activePreview;

function typeFromName(name) {
    const extension = name.split('.').at(-1)?.toLowerCase();
    return Object.hasOwn(types, extension) ? types[extension] : undefined;
}

function openPreview(name, load) {
    activePreview?.();
    const controller = new AbortController();
    const body = h('div', { class: 'file-preview-content' }, h('p', { role: 'status' }, 'Loading preview…'));
    const { dialog, close, footer } = modal({ title: name, body, className: 'file-preview-modal', actions: [{ label: 'Close' }] });
    activePreview = close;
    let objectUrl;
    dialog.addEventListener('close', () => {
        controller.abort();
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        if (activePreview === close) activePreview = undefined;
    }, { once: true });

    load(controller.signal).then(blob => {
        if (controller.signal.aborted) return;
        if (!Object.values(types).includes(blob.type)) throw new Error('Preview supports PDF, PNG, JPEG, GIF and WebP files.');
        objectUrl = URL.createObjectURL(blob);
        if (blob.type === 'application/pdf') {
            body.replaceChildren(h('iframe', { class: 'preview-pdf', title: 'PDF preview of ' + name, src: objectUrl }));
            footer.prepend(h('a', { class: 'btn ghost', href: objectUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Open PDF'));
        } else {
            const image = h('img', { src: objectUrl, alt: name });
            image.addEventListener('error', () => {
                body.textContent = 'This image could not be displayed.';
            }, { once: true });
            body.replaceChildren(image);
        }
    }).catch(error => {
        if (!controller.signal.aborted && !error.stale) body.textContent = error.message;
    });
}

onSignOut(() => activePreview?.());

function previewButton(name, load) {
    return h('button', {
        type: 'button', class: 'btn ghost sm-btn file-preview-btn', 'aria-label': 'Preview ' + name,
        onclick: () => openPreview(name, load)
    }, icon('eye'), 'Preview');
}

export function localFilePreview(file) {
    const type = typeFromName(file.name) || Object.values(types).find(candidate => candidate === file.type);
    return type ? previewButton(file.name, async () => file.slice(0, file.size, type)) : null;
}

export function attachmentPreview(file, projectId) {
    if (!typeFromName(file.name) && !Object.values(types).includes(file.mime_type)) return null;
    return previewButton(file.name, signal =>
        api('workspace/projects/' + encodeURIComponent(projectId) + '/files/' + encodeURIComponent(file.id) + '/preview',
            { responseType: 'blob', signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]) }));
}

export function attachmentList(files, projectId) {
    return h('ul', { class: 'files' }, files.map(file => h('li', {},
        icon('file'), h('span', { title: file.name }, file.name), h('small', {}, bytes(file.size)),
        attachmentPreview(file, projectId))));
}
