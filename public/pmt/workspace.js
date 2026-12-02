'use strict';

const byId = id => document.getElementById(id);
const login = byId('login-form');
const form = byId('request-form');
const listFilters = byId('list-filters');
const requestType = form.elements.request_type_id;
const projectType = form.elements.project_id;
const submit = byId('submit-request');
const sessionKey = 'dmap.pmt.session';
const apiBase = new URL('../', location.href);
const defaultFileSummary = 'Optional. Up to 5 files, 10 MB each.';
let session = null;
let sessionVersion = 0;
let projectVersion = 0;
let listVersion = 0;
let page = 1;
let appliedFilters = new URLSearchParams();
const tabLabels = { inprogress: 'In progress', pending: 'Pending', all: 'All projects' };
const emptyTabMessage = { inprogress: 'No projects in progress.', pending: 'No pending projects.', all: 'No projects found.' };
const statusTabs = { pending: 'pending', accepted: 'inprogress', assigned: 'inprogress', in_progress: 'inprogress' };
const initialTab = new URLSearchParams(location.search).get('tab');
let activeTab = Object.hasOwn(tabLabels, initialTab) ? initialTab : 'inprogress';
let catalogRequested = false;

function message(id, value = '', error = false) {
    const el = byId(id);
    el.textContent = value;
    el.hidden = !value;
    el.classList.toggle('error', error);
}

async function api(endpoint, options = {}) {
    const activeSession = sessionVersion;
    const headers = new Headers(options.headers);
    if (session) headers.set('Authorization', 'Bearer ' + session.accessToken);
    let response;
    try {
        response = await fetch(new URL(endpoint, apiBase), {
            ...options, headers, signal: AbortSignal.timeout(45000)
        });
    } catch (error) {
        throw new Error(error.name === 'TimeoutError' ? 'The server took too long to respond.' : 'Could not reach DMap. Check your connection and try again.');
    }
    if (activeSession !== sessionVersion) throw new Error('Your session changed.');
    const payload = await response.json().catch(() => null);
    if (activeSession !== sessionVersion) throw new Error('Your session changed.');
    if (response.status === 401 && session) {
        signOut('Your session ended. Sign in again.');
        throw new Error('Your session ended.');
    }
    if (!response.ok || payload?.success !== true) {
        throw new Error(response.status >= 500 ? 'DMap could not complete the request. Try again later.' :
            payload?.error || payload?.message || 'The server did not return the expected response.');
    }
    return payload;
}

const accountForms = { login, register: byId('register-form'), forgot: byId('forgot-form'),
    reset: byId('reset-form'), verify: byId('verify-form') };
let emailToken = '';
let authViewVersion = 0;

function showAuthView(view, focus = false) {
    authViewVersion++;
    for (const [name, panel] of Object.entries(accountForms)) {
        panel.hidden = name !== view;
        if (panel.hidden) panel.reset();
        message(name === 'login' ? 'login-error' : name + '-message');
    }
    if (view !== 'reset' && view !== 'verify') emailToken = '';
    if (focus) accountForms[view].querySelector('input, button')?.focus();
}

for (const button of document.querySelectorAll('[data-auth-view]')) {
    button.addEventListener('click', () => showAuthView(button.dataset.authView, true));
}

for (const [view, panel] of Object.entries(accountForms)) {
    if (view === 'login') continue;
    panel.addEventListener('submit', async event => {
        event.preventDefault();
        const fields = Object.fromEntries(new FormData(panel));
        const output = view + '-message';
        if (view === 'reset' && fields.password !== fields.confirmation) {
            message(output, 'The passwords must match.', true);
            return;
        }
        delete fields.confirmation;
        if (view === 'reset' || view === 'verify') fields.token = emailToken;
        const button = panel.querySelector('[type=submit]');
        const label = button.textContent;
        const version = authViewVersion;
        let completed = false;
        button.textContent = 'Please wait…';
        button.disabled = true;
        message(output);
        try {
            const result = await api('auth/' + panel.dataset.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(fields)
            });
            if (version !== authViewVersion) return;
            panel.reset();
            message(output, result.message);
            if (view === 'reset' || view === 'verify') {
                emailToken = '';
                completed = true;
            }
        } catch (error) {
            if (version === authViewVersion) message(output, error.message, true);
        } finally {
            button.textContent = label;
            button.disabled = completed;
        }
    });
}

function signOut(reason = '') {
    sessionVersion++;
    projectVersion++;
    listVersion++;
    session = null;
    sessionStorage.removeItem(sessionKey);
    form.reset();
    catalogRequested = false;
    listFilters.reset();
    appliedFilters = new URLSearchParams();
    message('submit-error');
    message('workspace-message');
    byId('file-summary').textContent = defaultFileSummary;
    byId('requests').replaceChildren();
    workspacePanels.clear();
    byId('request-list').removeAttribute('aria-busy');
    byId('workspace').hidden = true;
    byId('sign-in').hidden = false;
    showAuthView('login');
    message('login-error', reason, true);
}

function showWorkspace() {
    sessionVersion++;
    byId('sign-in').hidden = true;
    byId('workspace').hidden = false;
    const name = session.name || 'My account';
    byId('account-name').textContent = name;
    byId('avatar').textContent = name.trim()[0]?.toUpperCase() || 'D';
    showView('projects');
}

const passwordInput = byId('login-password');
const passwordToggle = byId('toggle-password');

function setPasswordVisible(visible) {
    passwordInput.type = visible ? 'text' : 'password';
    passwordToggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
    passwordToggle.classList.toggle('is-visible', visible);
}

passwordToggle.addEventListener('click', () => setPasswordVisible(passwordInput.type === 'password'));
login.addEventListener('reset', () => setPasswordVisible(false));

login.addEventListener('submit', async event => {
    event.preventDefault();
    const button = login.querySelector('button[type=submit]');
    button.disabled = true;
    button.textContent = 'Signing in…';
    message('login-error');
    try {
        const result = await api('auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: login.elements.email.value.trim(),
                password: login.elements.password.value,
                loginType: 'email'
            })
        });
        if (!result.accessToken) throw new Error('DMap did not return a session.');
        session = { accessToken: result.accessToken, name: result.user?.name };
        sessionStorage.setItem(sessionKey, JSON.stringify(session));
        login.reset();
        showWorkspace();
        if (typeof result.passwordExpiryWarning === 'string') {
            message('workspace-message', result.passwordExpiryWarning);
        }
    } catch (error) {
        message('login-error', error.message, true);
    } finally {
        button.disabled = false;
        button.textContent = 'Sign in';
    }
});

function options(select, placeholder, items = []) {
    select.replaceChildren(new Option(placeholder, ''), ...items.map(item => new Option(item.label, item.id)));
}

function chips(container, name, values) {
    const labels = values.map(value => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.name = name;
        input.value = value;
        label.append(input, value);
        return label;
    });
    byId(container).replaceChildren(...labels);
}

async function loadCatalog() {
    const version = sessionVersion;
    requestType.disabled = true;
    submit.disabled = true;
    options(requestType, 'Loading request types…');
    options(projectType, 'Select a request type first');
    projectType.disabled = true;
    byId('retry-catalog').hidden = true;
    message('catalog-error');
    try {
        const [types, brief] = await Promise.all([
            api('request-types'), api('work-requests/about-project-options')
        ]);
        if (version !== sessionVersion) return;
        const items = Object.entries(types.data).flatMap(([label, items]) =>
            items.map(item => ({ id: item.id, label: items.length > 1 && item.description ? label + ' · ' + item.description : label })));
        if (!items.length) throw new Error('No request types are available.');
        options(requestType, 'Select request type', items);
        chips('devices', 'output_devices', brief.data.output_devices);
        chips('audiences', 'target_audience', brief.data.target_audience);
        requestType.disabled = false;
    } catch (error) {
        if (version !== sessionVersion) return;
        options(requestType, 'Request types unavailable');
        message('catalog-error', error.message, true);
        byId('retry-catalog').hidden = false;
    }
}

async function loadProjectTypes() {
    const version = ++projectVersion;
    const id = requestType.value;
    projectType.disabled = true;
    submit.disabled = true;
    message('catalog-error');
    byId('retry-catalog').hidden = true;
    options(projectType, id ? 'Loading project types…' : 'Select a request type first');
    if (!id) return;
    try {
        const result = await api('work-requests/project-types?' + new URLSearchParams({ request_type_id: id }));
        if (version !== projectVersion) return;
        options(projectType, result.data.length ? 'Select project type (optional)' : 'No project types available',
            result.data.map(item => ({ id: item.id, label: item.project_type })));
        projectType.disabled = !result.data.length;
        submit.disabled = false;
    } catch (error) {
        if (version !== projectVersion) return;
        options(projectType, 'Project types unavailable');
        message('catalog-error', error.message, true);
        byId('retry-catalog').hidden = false;
    }
}

const sections = {
    projects: ['request-list', 'list-view'],
    team: ['team-projects', 'team-view'],
    activity: ['activity-page', 'activity-view'],
    profile: ['profile-page', 'profile-view'],
    request: ['new-request', 'list-view']
};

function showView(view) {
    for (const [section] of Object.values(sections)) byId(section).hidden = true;
    for (const [, button] of Object.values(sections)) byId(button).removeAttribute('aria-current');
    const [section, button] = sections[view];
    byId(section).hidden = false;
    byId(button).setAttribute('aria-current', 'page');
    if (view === 'projects') {
        selectProjectTab(activeTab);
        loadRequests(1);
    } else if (view === 'request' && !catalogRequested) {
        catalogRequested = true;
        loadCatalog();
    } else if (view === 'team' || view === 'activity') {
        workspacePanels.loadList(view);
    } else if (view === 'profile') {
        workspacePanels.profile();
    }
    window.scrollTo(0, 0);
}

function selectProjectTab(tab) {
    activeTab = tab;
    for (const button of byId('project-views').querySelectorAll('[data-project-tab]')) {
        button.setAttribute('aria-pressed', String(button.dataset.projectTab === tab));
    }
    const url = new URL(location.href);
    url.searchParams.set('tab', tab);
    history.replaceState(null, '', url);
}

function statusLabel(status) {
    return (status || 'unknown').replaceAll('_', ' ');
}

function taskProgress(tasks) {
    const block = document.createElement('div');
    block.className = 'task-progress';
    const caption = document.createElement('div');
    caption.className = 'progress-caption';
    const complete = tasks.filter(task => task.status === 'completed').length;
    const active = tasks.filter(task => task.status === 'in_progress').length;
    const label = document.createElement('strong');
    label.textContent = 'Task progress';
    const count = document.createElement('span');
    count.textContent = complete + ' of ' + tasks.length + ' complete';
    caption.append(label, count);
    const segments = document.createElement('ol');
    segments.className = 'task-segments';
    for (const [index, task] of tasks.entries()) {
        const segment = document.createElement('li');
        const text = document.createElement('span');
        text.className = 'visually-hidden';
        text.textContent = (task.name || 'Task ' + (index + 1)) + '. ' + statusLabel(task.status);
        segment.title = text.textContent;
        segment.dataset.state = task.status === 'completed' ? 'complete'
            : task.status === 'in_progress' ? 'active' : 'waiting';
        segment.append(text);
        segments.append(segment);
    }
    if (active) {
        const running = document.createElement('span');
        running.className = 'active-task-count';
        running.textContent = active + ' in progress';
        block.append(caption, segments, running);
    } else {
        block.append(caption, segments);
    }
    return block;
}

function projectCard(request) {
    const row = document.createElement('li');
    row.className = 'project-card';
    row.dataset.projectId = request.id;
    row.dataset.snapshot = JSON.stringify(request);
    const header = document.createElement('div');
    header.className = 'project-card-header';
    const identity = document.createElement('div');
    const title = document.createElement('h2');
    const open = document.createElement('button');
    const meta = document.createElement('small');
    const badge = document.createElement('span');
    open.type = 'button';
    open.className = 'project-title-button';
    open.textContent = request.project_name;
    open.addEventListener('click', () => workspacePanels.openProject(request.id));
    row.addEventListener('click', event => {
        if (!event.target.closest('button, details') && !window.getSelection()?.toString()) {
            workspacePanels.openProject(request.id);
        }
    });
    title.append(open);
    meta.textContent = [request['requester.name'], request.brand, '#' + request.id].filter(Boolean).join(' · ');
    const tasks = request.tasks || [];
    const deadlines = tasks.map(task => task.deadline).filter(Boolean).sort();
    const caption = document.createElement('div');
    caption.className = 'project-card-aside';
    const deadline = formatPmtDate(deadlines.at(-1));
    if (deadline) {
        const date = document.createElement('span');
        date.className = 'project-date';
        date.textContent = 'Due ' + deadline;
        caption.append(date);
    }
    badge.className = 'status';
    badge.dataset.status = request.status || '';
    badge.textContent = statusLabel(request.status);
    identity.append(title, meta);
    caption.append(badge);
    header.append(identity, caption);
    row.append(header);
    if (request.status !== 'pending' && tasks.length) {
        row.append(taskProgress(tasks));
        const approvals = tasks.filter(task => task.review_stage === 'pm_review').length;
        if (approvals) {
            const callout = document.createElement('p');
            callout.className = 'approval-callout';
            callout.textContent = approvals + (approvals === 1 ? ' task awaiting approval' : ' tasks awaiting approval');
            row.append(callout);
        }
        const details = document.createElement('details');
        details.className = 'card-tasks';
        const heading = document.createElement('summary');
        heading.textContent = 'Tasks';
        const list = document.createElement('ul');
        for (const task of tasks) {
            const item = document.createElement('li');
            const name = document.createElement('span');
            const state = document.createElement('small');
            name.textContent = task.name;
            state.textContent = statusLabel(task.status);
            item.append(name, state);
            list.append(item);
        }
        details.append(heading, list);
        row.append(details);
    } else {
        const note = document.createElement('p');
        note.className = 'project-state-note';
        note.textContent = request.status === 'pending' ? 'Waiting for manager acceptance.'
            : ['accepted', 'assigned', 'in_progress'].includes(request.status) ? 'Waiting for tasks to be created.'
                : 'No tasks recorded.';
        row.append(note);
    }
    return row;
}

function updateProjectCards(list, requests) {
    const current = new Map([...list.children].map(card => [card.dataset.projectId, card]));
    const next = requests.map(request => {
        const previous = current.get(String(request.id));
        if (previous?.dataset.snapshot === JSON.stringify(request)) return previous;
        const card = projectCard(request);
        if (previous) {
            const tasks = card.querySelector('.card-tasks');
            if (tasks) tasks.open = previous.querySelector('.card-tasks')?.open || false;
        }
        return card;
    });
    if (next.length !== current.size || next.some((card, index) => card !== list.children[index])) {
        list.replaceChildren(...next);
    }
}

async function loadRequests(targetPage, background = false) {
    const version = ++listVersion;
    const list = byId('requests');
    const status = byId('list-status');
    if (!background) {
        byId('request-list').setAttribute('aria-busy', 'true');
        byId('retry-list').hidden = true;
        byId('pagination').hidden = true;
        list.replaceChildren();
        status.textContent = 'Loading projects…';
    }
    try {
        const params = new URLSearchParams(appliedFilters);
        params.set('tab', activeTab);
        params.set('page', targetPage);
        params.set('limit', 15);
        const result = await api('work-requests/my-requests?' + params);
        if (version !== listVersion) return;
        page = targetPage;
        if (background && targetPage > 1 && !result.data.length) {
            await loadRequests(1);
            return;
        }
        status.textContent = result.data.length ? '' : emptyTabMessage[activeTab];
        updateProjectCards(list, result.data);
        const hasNext = page < (result.pagination?.total_pages ?? Math.ceil((result.pagination?.total ?? result.data.length) / 15));
        byId('previous').disabled = page === 1;
        byId('next').disabled = !hasNext;
        byId('page-number').textContent = 'Page ' + page;
        byId('pagination').hidden = page === 1 && !hasNext;
    } catch (error) {
        if (version !== listVersion || background) return;
        status.textContent = error.message;
        byId('retry-list').hidden = false;
        byId('retry-list').onclick = () => loadRequests(targetPage);
    } finally {
        if (version === listVersion) byId('request-list').removeAttribute('aria-busy');
    }
}

const brief = form.elements.description;
function updateBriefWordCount() {
    const words = brief.value.trim().split(/\s+/).filter(Boolean).length;
    byId('brief-word-count').textContent = words + ' / 100 words · minimum 10';
    brief.setCustomValidity(words && (words < 10 || words > 100) ? 'Enter 10 to 100 words.' : '');
}
brief.addEventListener('input', updateBriefWordCount);
form.addEventListener('reset', () => queueMicrotask(updateBriefWordCount));
const confirmation = byId('confirm-request');

form.addEventListener('submit', event => {
    event.preventDefault();
    if (submit.disabled) return;
    byId('confirm-request-name').textContent = form.elements.project_name.value.trim();
    confirmation.showModal();
});

byId('confirm-submit').addEventListener('click', async () => {
    confirmation.close();
    if (submit.disabled) return;
    const version = sessionVersion;
    const data = new FormData(form);
    for (const field of ['project_name', 'brand', 'description', 'remarks', 'project_id']) {
        const value = data.get(field)?.trim();
        if (value) data.set(field, value);
        else data.delete(field);
    }
    if (!data.has('project_name') || !data.has('description')) {
        message('submit-error', 'Enter a project name and description.', true);
        return;
    }
    if (!form.elements.documents.files.length) data.delete('documents');
    const output_devices = data.getAll('output_devices');
    const target_audience = data.getAll('target_audience');
    data.delete('output_devices');
    data.delete('target_audience');
    if (output_devices.length || target_audience.length) {
        data.set('about_project', JSON.stringify({ output_devices, target_audience }));
    }
    submit.disabled = true;
    submit.textContent = 'Submitting…';
    const controls = [...form.elements].filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    message('submit-error');
    message('workspace-message');
    try {
        const result = await api('work-requests', { method: 'POST', body: data });
        form.reset();
        byId('file-summary').textContent = defaultFileSummary;
        listFilters.reset();
        appliedFilters = new URLSearchParams();
        message('workspace-message', 'Request #' + result.data.workRequest.id + ' submitted.');
        selectProjectTab('pending');
        showView('projects');
    } catch (error) {
        if (version === sessionVersion) {
            message('submit-error', error.message + ' If the result is unclear, check Projects before submitting again.', true);
        }
    } finally {
        controls.forEach(control => { control.disabled = false; });
        submit.textContent = 'Review and submit';
        if (version === sessionVersion) {
            submit.disabled = !requestType.value;
            if (!requestType.value) {
                options(projectType, 'Select a request type first');
                projectType.disabled = true;
            }
        }
    }
});

requestType.addEventListener('change', loadProjectTypes);
byId('retry-catalog').addEventListener('click', () => requestType.disabled ? loadCatalog() : loadProjectTypes());
byId('documents').addEventListener('change', event => {
    byId('file-summary').textContent = Array.from(event.target.files, file => file.name).join(', ') || defaultFileSummary;
});
const workspacePanels = createWorkspacePanels({ api, byId, projectCard, statusLabel, taskProgress });
for (const view of ['team', 'activity', 'profile']) {
    byId(view + '-view').addEventListener('click', () => showView(view));
}
byId('cancel-new').addEventListener('click', () => showView('projects'));
byId('completed-projects').addEventListener('click', () => {
    listFilters.reset();
    listFilters.elements.status.value = 'completed';
    appliedFilters = new URLSearchParams({ status: 'completed' });
    selectProjectTab('all');
    showView('projects');
});
byId('profile-logout').addEventListener('click', () => byId('logout').click());
for (const button of document.querySelectorAll('[data-close-dialog]')) {
    button.addEventListener('click', () => byId(button.dataset.closeDialog).close());
}
byId('list-view').addEventListener('click', () => showView('projects'));
byId('projects-new').addEventListener('click', () => showView('request'));
byId('refresh-projects').addEventListener('click', () => loadRequests(page));
setInterval(() => {
    const view = byId('request-list');
    if (session && !document.hidden && !view.hidden && !view.hasAttribute('aria-busy') && byId('retry-list').hidden) {
        loadRequests(page, true);
    }
}, 25000);
for (const button of byId('project-views').querySelectorAll('[data-project-tab]')) {
    button.addEventListener('click', () => {
        listFilters.elements.status.value = '';
        appliedFilters.delete('status');
        selectProjectTab(button.dataset.projectTab);
        loadRequests(1);
    });
}
listFilters.addEventListener('submit', event => {
    event.preventDefault();
    appliedFilters = new URLSearchParams();
    for (const [field, value] of new FormData(listFilters)) {
        if (value.trim()) appliedFilters.set(field, value.trim());
    }
    const status = appliedFilters.get('status');
    if (status) selectProjectTab(statusTabs[status] || 'all');
    loadRequests(1);
});
byId('previous').addEventListener('click', () => loadRequests(page - 1));
byId('next').addEventListener('click', () => loadRequests(page + 1));
byId('logout').addEventListener('click', async () => {
    const button = byId('logout');
    button.disabled = true;
    const version = sessionVersion;
    let reason = '';
    try {
        await api('auth/logout', { method: 'POST' });
    } catch {
        reason = 'Signed out of this tab. DMap could not confirm server sign-out.';
    } finally {
        if (version === sessionVersion) signOut(reason);
        button.disabled = false;
    }
});

try {
    session = JSON.parse(sessionStorage.getItem(sessionKey));
} catch {
    sessionStorage.removeItem(sessionKey);
}
const emailLink = new URLSearchParams(location.hash.slice(1));
const linkMode = emailLink.get('mode');
const linkToken = emailLink.get('token') || '';
if (['reset', 'verify'].includes(linkMode)) {
    history.replaceState(null, '', location.pathname + location.search);
    signOut();
    emailToken = linkToken;
    showAuthView(linkMode, true);
} else if (session?.accessToken) showWorkspace();
else signOut();
