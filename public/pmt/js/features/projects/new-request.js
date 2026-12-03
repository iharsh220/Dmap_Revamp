import { localFilePreview } from './file-preview.js';
// New Work Request: same fields and rules as the reference form, with a confirmation step.
import { h, icon } from '../../core/dom.js';
import { api } from '../../core/api.js';
import { words, bytes, formatDate } from '../../core/format.js';
import { toast, modal } from '../../core/ui.js';
import { navigate } from '../../router.js';

const MAX_FILES = 5;           // server limit (src/modules/work-requests/routes.js)
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const plans = [
    ['low', 'Visionary Request', 'Planned well in advance with clear intent.'],
    ['medium', 'Well-timed Request', 'Submitted with adequate notice for smooth delivery.'],
    ['high', 'Rushed Request', 'Requires urgent turnaround.'],
    ['critical', 'Delayed Request', 'Submitted late, affecting timelines.']
];

export function renderNewRequest(page) {
    let files = [];
    let projectVersion = 0;
    let planning = {};
    const errors = new Map();

    const name = h('input', { name: 'project_name', maxlength: 255, required: true, placeholder: 'E.g., Q4 Campaign Creatives, Product Launch Video' });
    const description = h('textarea', { name: 'description', rows: 5, maxlength: 12000, required: true,
        placeholder: 'Describe the project requirements, objectives and details that can help the team understand your needs better.' });
    const meterFill = h('span', { class: 'meter-fill' });
    const wordNote = h('small', { class: 'hint error-text' }, 'Minimum 10 words required');
    const wordCount = h('small', { class: 'hint' }, '0 / 100 words');
    const brand = h('input', { name: 'brand', maxlength: 50, required: true, placeholder: 'Enter your brand name' });
    const brandCount = h('small', { class: 'hint' }, '0 / 50');
    const workTypes = h('div', { class: 'choice-cards', role: 'radiogroup', 'aria-label': 'Type of work' }, Array.from({ length: 6 }, () => h('span', { class: 'sk sk-card' })));
    const projectType = h('select', { name: 'project_id', required: true, disabled: true }, h('option', { value: '' }, 'Select a type of work first'));
    const devices = h('div', { class: 'check-pills' });
    const audiences = h('div', { class: 'check-pills' });
    const planningOptions = h('div', { class: 'planning-options', role: 'radiogroup', 'aria-label': 'How planned is your request?' });
    const selectedPlan = h('span', {}, 'Select request planning');
    const planPicker = h('details', { class: 'planning-picker' },
        h('summary', {}, selectedPlan, icon('chevron')), planningOptions);
    const deliveryDate = h('input', { type: 'date', name: 'requested_delivery_date', required: true, disabled: true,
        'aria-label': 'Requested delivery date', 'aria-describedby': 'delivery-date-hint' });
    const dateHint = h('small', { class: 'hint', id: 'delivery-date-hint' }, 'Choose a planning option first.');
    const priorityValue = () => form.querySelector('[name=priority]:checked')?.value;

    function updateDate() {
        const option = planning[priorityValue()];
        deliveryDate.disabled = !option;
        deliveryDate.min = option?.earliest_date || '';
        dateHint.textContent = option
            ? 'Earliest available date: ' + formatDate(option.earliest_date) + '. Select a weekday.'
            : 'Choose a planning option first.';
    }

    function drawPlanning(options) {
        const current = priorityValue();
        planning = options || {};
        planningOptions.replaceChildren(...plans.flatMap(([value, title, text]) => {
            const option = planning[value];
            if (!option) return [];
            return [h('label', { class: 'planning-option' },
                h('input', { type: 'radio', name: 'priority', value, checked: value === current, onchange: () => {
                    selectedPlan.textContent = title;
                    updateDate();
                    deliveryDate.value = option.earliest_date;
                    sync();
                }, onclick: () => {
                    planPicker.open = false;
                    planPicker.querySelector('summary').focus();
                } }),
                h('span', {}, h('strong', {}, title), h('small', {}, text)),
                h('span', { class: 'planning-earliest' }, h('small', {}, option.working_days + ' working days'),
                    h('time', { datetime: option.earliest_date }, formatDate(option.earliest_date))))];
        }));
        updateDate();
    }

    const fileInput = h('input', { type: 'file', multiple: true, id: 'files', class: 'visually-hidden',
        accept: 'image/*,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip' });
    const fileList = h('ul', { class: 'file-list' });
    const drop = h('div', { class: 'dropzone' }, h('span', { class: 'drop-icon' }, icon('upload')),
        h('p', {}, h('strong', {}, 'Drag & drop files here'), ' or ', h('label', { for: 'files', class: 'link-btn' }, 'browse')),
        h('small', {}, 'Images, PDFs, documents, presentations · up to ' + MAX_FILES + ' files, 10 MB each'), fileInput);
    const submit = h('button', { type: 'submit', class: 'btn primary lg', disabled: true }, 'Submit');
    const form = h('form', { class: 'request-form', novalidate: true });

    const section = (step, title, ...content) => h('section', { class: 'form-card spot', style: { '--i': step } },
        h('header', {}, h('span', { class: 'step' }, String(step)), h('h2', {}, title)), content);
    const fieldBox = (labelText, key, control, ...after) => h('div', { class: 'field', dataset: { key } },
        h('span', { class: 'field-label' }, labelText, h('em', { class: 'req' }, ' *')), control, ...after, h('small', { class: 'field-error', hidden: true }));

    form.append(
        section(1, 'About the project',
            fieldBox('Give your project a clear name', 'name', name),
            fieldBox('Tell us about your project (minimum 10 words)', 'description', description,
                h('div', { class: 'meter', 'aria-hidden': 'true' }, meterFill), h('div', { class: 'row-between' }, wordNote, wordCount)),
            fieldBox('Which brand is this for? (Max 50 characters)', 'brand', brand, h('div', { class: 'row-end' }, brandCount))),
        section(2, 'What do you need?',
            fieldBox('What type of work do you need?', 'work', workTypes),
            fieldBox('What type of project do you need?', 'project', h('div', { class: 'select' }, projectType, icon('chevron')))),
        section(3, 'Where & who',
            fieldBox('Where do you need this published?', 'devices', devices),
            fieldBox('Whom are you targeting?', 'audience', audiences)),
        section(4, 'Briefs & references',
            h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Upload briefs, references, designs or inspirations'), drop, fileList)),
        section(5, 'How planned is your request?',
            fieldBox('Request planning', 'plan', planPicker),
            fieldBox('Requested delivery date', 'delivery', deliveryDate, dateHint)),
        h('div', { class: 'form-actions' },
            h('button', { type: 'button', class: 'btn ghost lg', onclick: () => navigate('/projects') }, 'Cancel'), submit));

    page.append(
        h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, 'New Work Request'), h('p', {}, 'Give the creative team a clear brief.')),
            h('a', { class: 'icon-btn', href: '#/projects', 'aria-label': 'Close' }, icon('close'))),
        form);

    function dateError() {
        if (deliveryDate.disabled) return '';
        if (!deliveryDate.value) return 'Select a requested delivery date.';
        if (deliveryDate.validity.rangeUnderflow) return 'Choose a date on or after ' + formatDate(deliveryDate.min) + '.';
        const day = new Date(deliveryDate.value + 'T00:00:00Z').getUTCDay();
        return day === 0 || day === 6 ? 'Choose a weekday for the requested delivery date.' : '';
    }

    function checks() {
        const count = words(description.value);
        return {
            name: name.value.trim() ? '' : 'Enter a project name.',
            description: count < 10 ? 'Minimum 10 words required' : count > 100 ? 'Keep the brief within 100 words' : '',
            brand: brand.value.trim() ? '' : 'Enter the brand.',
            work: form.querySelector('[name=request_type_id]:checked') ? '' : 'Select the type of work.',
            project: projectType.value ? '' : 'Select the project type.',
            devices: form.querySelector('[name=output_devices]:checked') ? '' : 'Select at least one place to publish.',
            audience: form.querySelector('[name=target_audience]:checked') ? '' : 'Select at least one audience.',
            plan: priorityValue() ? '' : 'Choose how planned this request is.',
            delivery: dateError()
        };
    }

    function sync(showAll = false) {
        const count = words(description.value);
        meterFill.style.width = Math.min(100, count) + '%';
        meterFill.dataset.state = count < 10 ? 'low' : count > 100 ? 'over' : 'ok';
        wordCount.textContent = count + ' / 100 words';
        wordNote.textContent = count < 10 ? 'Minimum 10 words required' : count > 100 ? 'Too long — trim to 100 words' : 'Looks good';
        wordNote.classList.toggle('error-text', count < 10 || count > 100);
        brandCount.textContent = brand.value.length + ' / 50';
        const result = checks();
        for (const [key, message] of Object.entries(result)) {
            const box = form.querySelector('[data-key="' + key + '"]');
            const touched = showAll || errors.has(key);
            const out = box?.querySelector('.field-error');
            if (!out) continue;
            out.textContent = touched ? message : '';
            out.hidden = !touched || !message;
            box.classList.toggle('invalid', touched && !!message);
        }
        submit.disabled = Object.values(result).some(Boolean);
    }

    form.addEventListener('input', () => sync());
    form.addEventListener('focusout', event => {
        // Let preview clicks finish before showing validation that can move the file row.
        if (event.relatedTarget?.closest('.file-preview-btn')) return;
        const key = event.target.closest('[data-key]')?.dataset.key;
        if (key) { errors.set(key, true); sync(); }
    });

    function pills(container, group, values) {
        container.replaceChildren(...values.map(value => h('label', { class: 'pill-check' },
            h('input', { type: 'checkbox', name: group, value }), h('span', {}, icon('check'), value))));
    }

    function addFiles(list) {
        for (const file of list) {
            if (files.length >= MAX_FILES) { toast('You can attach up to ' + MAX_FILES + ' files.', 'error'); break; }
            if (file.size > MAX_FILE_BYTES) { toast(file.name + ' is larger than 10 MB.', 'error'); continue; }
            if (files.some(f => f.name === file.name && f.size === file.size)) continue;
            files.push(file);
        }
        fileInput.value = '';
        drawFiles();
    }

    function drawFiles() {
        fileList.replaceChildren(...files.map((file, i) => h('li', { style: { '--i': i } }, icon('file'), h('span', {}, file.name), h('small', {}, bytes(file.size)), localFilePreview(file),
            h('button', { type: 'button', class: 'icon-btn sm', 'aria-label': 'Remove ' + file.name, onclick: () => { files.splice(i, 1); drawFiles(); } }, icon('close')))));
    }

    fileInput.addEventListener('change', () => addFiles(fileInput.files));
    for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, e => { e.preventDefault(); drop.classList.add('over'); });
    for (const type of ['dragleave', 'drop']) drop.addEventListener(type, e => { e.preventDefault(); drop.classList.remove('over'); });
    drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));

    async function loadProjectTypes(id) {
        const mine = ++projectVersion;
        projectType.disabled = true;
        projectType.replaceChildren(h('option', { value: '' }, 'Loading project types…'));
        try {
            const result = await api('work-requests/project-types?' + new URLSearchParams({ request_type_id: id }));
            if (mine !== projectVersion) return;
            projectType.replaceChildren(h('option', { value: '' }, result.data.length ? 'Select project type' : 'No project types available'),
                ...result.data.map(item => h('option', { value: item.id }, item.project_type)));
            projectType.disabled = !result.data.length;
        } catch (error) {
            if (mine !== projectVersion || error.stale) return;
            projectType.replaceChildren(h('option', { value: '' }, 'Project types unavailable'));
            toast(error.message, 'error');
        }
        sync();
    }

    async function loadCatalog() {
        try {
            const [types, brief] = await Promise.all([api('request-types'), api('work-requests/about-project-options')]);
            const items = Object.entries(types.data).flatMap(([title, list]) => list.map(item => ({ id: item.id, title, text: item.description })));
            workTypes.replaceChildren(...items.map((item, i) => h('label', { class: 'choice-card', style: { '--i': i } },
                h('input', { type: 'radio', name: 'request_type_id', value: item.id, onchange: () => loadProjectTypes(item.id) }),
                h('strong', {}, item.title), item.text ? h('small', {}, item.text) : null, h('span', { class: 'tick' }, icon('check')))));
            pills(devices, 'output_devices', brief.data.output_devices);
            pills(audiences, 'target_audience', brief.data.target_audience);
            drawPlanning(brief.data.planning);
            sync();
        } catch (error) {
            if (error.stale) return;
            workTypes.replaceChildren(h('div', { class: 'inline-error' }, error.message, ' ',
                h('button', { type: 'button', class: 'link-btn', onclick: loadCatalog }, 'Retry')));
        }
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        sync(true);
        if (submit.disabled) {
            form.querySelector('.invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        const plan = plans.find(([value]) => value === form.querySelector('[name=priority]:checked').value);
        const work = form.querySelector('[name=request_type_id]:checked').closest('.choice-card').querySelector('strong').textContent;
        const { footer } = modal({ title: 'Submit work request?', className: 'confirm',
            body: h('dl', { class: 'kv-list compact' },
                h('div', { class: 'kv-row' }, h('dt', {}, 'Project'), h('dd', {}, name.value.trim())),
                h('div', { class: 'kv-row' }, h('dt', {}, 'Type of work'), h('dd', {}, work + ' · ' + projectType.selectedOptions[0].textContent)),
                h('div', { class: 'kv-row' }, h('dt', {}, 'Brand'), h('dd', {}, brand.value.trim())),
                h('div', { class: 'kv-row' }, h('dt', {}, 'Planning'), h('dd', {}, plan[1])),
                h('div', { class: 'kv-row' }, h('dt', {}, 'Requested delivery date'), h('dd', {}, formatDate(deliveryDate.value))),
                h('div', { class: 'kv-row' }, h('dt', {}, 'Attachments'), h('dd', {}, files.length ? files.length + ' file(s)' : 'None'))),
            actions: [{ label: 'Back to brief' }, { label: 'Submit request', class: 'btn primary', onClick: close => send(close, footer.lastChild) }] });
    });

    async function send(close, button) {
        button.disabled = true;
        button.classList.add('loading');
        const data = new FormData();
        data.set('project_name', name.value.trim());
        data.set('description', description.value.trim());
        data.set('brand', brand.value.trim());
        data.set('request_type_id', form.querySelector('[name=request_type_id]:checked').value);
        data.set('project_id', projectType.value);
        data.set('priority', priorityValue());
        data.set('requested_delivery_date', deliveryDate.value);
        data.set('about_project', JSON.stringify({
            output_devices: [...form.querySelectorAll('[name=output_devices]:checked')].map(i => i.value),
            target_audience: [...form.querySelectorAll('[name=target_audience]:checked')].map(i => i.value)
        }));
        for (const file of files) data.append('documents', file);
        try {
            const result = await api('work-requests', { method: 'POST', body: data });
            close();
            sessionStorage.setItem('dmap.flash', 'Request #' + result.data.workRequest.id + ' submitted. It is waiting for manager acceptance.');
            navigate('/projects?tab=pending');
        } catch (error) {
            button.disabled = false;
            button.classList.remove('loading');
            if (!error.stale) toast(error.message + ' If the result is unclear, check Projects before submitting again.', 'error');
        }
    }

    loadCatalog();
    sync();
    requestAnimationFrame(() => name.focus({ preventScroll: true }));
    return () => { projectVersion++; };
}
