'use strict';

function createWorkspacePanels({ api, byId, projectCard, statusLabel, taskProgress }) {
    let generation = 0;
    let activityTab = 'active';
    const pages = { team: 1, activity: 1 };
    const inputs = { team: byId('team-search'), activity: byId('activity-search') };

    function clear() {
        generation++;
        for (const kind of Object.keys(inputs)) {
            byId(kind + '-results').replaceChildren();
            byId(kind + '-status').textContent = '';
            byId(kind + '-pagination').hidden = true;
            inputs[kind].reset();
            pages[kind] = 1;
        }
        byId('profile-card').hidden = true;
        byId('profile-name').textContent = '';
        byId('profile-fields').replaceChildren();
        byId('project-dialog-body').replaceChildren();
        const dialog = byId('project-dialog');
        if (dialog.open) dialog.close();
    }

    function addFields(list, fields) {
        for (const [name, value] of fields) {
            if (!value) continue;
            const label = document.createElement('dt');
            const detail = document.createElement('dd');
            label.textContent = name;
            detail.textContent = value;
            list.append(label, detail);
        }
    }

    function activityCard(activity) {
        const item = document.createElement('li');
        item.className = 'project-card activity-card';
        const header = document.createElement('div');
        header.className = 'project-card-header';
        const title = document.createElement('h2');
        title.textContent = activity.name;
        const status = document.createElement('span');
        status.className = 'status';
        status.textContent = activity.active ? 'Active' : 'Archived';
        header.append(title, status);
        const fields = document.createElement('dl');
        addFields(fields, [
            ['Start', formatPmtDate(activity.starts_on)], ['End', formatPmtDate(activity.ends_on)],
            ['Visible to', activity.audience], ['Description', activity.description], ['Comment', activity.remarks]
        ]);
        const links = document.createElement('div');
        links.className = 'activity-links';
        for (const [label, url] of [['Activity link', activity.activity_url], ['Data link', activity.data_url]]) {
            if (url && /^https?:\/\//i.test(url)) {
                const link = document.createElement('a');
                link.href = url;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.textContent = label;
                links.append(link);
            }
        }
        item.append(header, fields, links);
        return item;
    }

    async function loadList(kind, page = 1) {
        const version = ++generation;
        const status = byId(kind + '-status');
        const list = byId(kind + '-results');
        const pagination = byId(kind + '-pagination');
        const params = new URLSearchParams({ page });
        const search = inputs[kind].elements.search.value.trim();
        if (search) params.set('search', search);
        if (kind === 'activity') params.set('tab', activityTab);
        status.textContent = kind === 'team' ? 'Loading team projects…' : 'Loading activities…';
        list.replaceChildren();
        pagination.hidden = true;
        try {
            const result = await api('workspace/' + (kind === 'team' ? 'team-projects' : 'activities') + '?' + params);
            if (version !== generation) return;
            pages[kind] = page;
            status.textContent = result.data.length ? '' : kind === 'team' ? 'No projects found.' : 'No activities found.';
            list.append(...result.data.map(kind === 'team' ? projectCard : activityCard));
            const hasNext = page < result.pagination.total_pages;
            byId(kind + '-previous').disabled = page <= 1;
            byId(kind + '-next').disabled = !hasNext;
            byId(kind === 'team' ? 'team-page' : 'activity-page-number').textContent = 'Page ' + page;
            pagination.hidden = page <= 1 && !hasNext;
        } catch (error) {
            if (version === generation) status.textContent = error.message;
        }
    }

    async function profile() {
        const version = ++generation;
        const status = byId('profile-status');
        status.textContent = 'Loading your profile…';
        byId('profile-card').hidden = true;
        try {
            const { data } = await api('workspace/profile');
            if (version !== generation) return;
            byId('profile-name').textContent = data.name || 'My account';
            const fields = byId('profile-fields');
            fields.replaceChildren();
            addFields(fields, [['Work email', data.email], ['Job role', data.role], ['Department', data.department],
                ['Divisions', data.divisions.join(', ')]]);
            byId('profile-card').hidden = false;
            status.textContent = '';
        } catch (error) {
            if (version === generation) status.textContent = error.message;
        }
    }

    let detailVersion = 0;
    async function openProject(id) {
        const dialog = byId('project-dialog');
        const version = ++detailVersion;
        const status = byId('project-dialog-status');
        const body = byId('project-dialog-body');
        byId('project-dialog-title').textContent = 'Project details';
        status.textContent = 'Loading project…';
        body.replaceChildren();
        if (!dialog.open) dialog.showModal();
        try {
            const { data } = await api('workspace/projects/' + encodeURIComponent(id));
            if (version !== detailVersion || !dialog.open) return;
            byId('project-dialog-title').textContent = data.project_name;
            const metadata = document.createElement('dl');
            addFields(metadata, [['Status', statusLabel(data.status)], ['Priority', statusLabel(data.priority)],
                ['Brand', data.brand], ['Requester', data['requester.name']], ['Requested', formatPmtDate(data.requested_at)]]);
            const description = document.createElement('p');
            description.className = 'project-detail-copy';
            description.textContent = data.description;
            body.append(metadata, description);
            if (data.tasks.length) {
                body.append(taskProgress(data.tasks));
                const tasks = document.createElement('ul');
                tasks.className = 'dialog-tasks';
                for (const task of data.tasks) {
                    const item = document.createElement('li');
                    const title = document.createElement('strong');
                    const taskState = document.createElement('span');
                    title.textContent = task.name;
                    taskState.textContent = task.review_stage === 'pm_review' ? 'Awaiting approval' : statusLabel(task.status);
                    item.append(title, taskState);
                    tasks.append(item);
                }
                body.append(tasks);
            }
            status.textContent = '';
        } catch (error) {
            if (version === detailVersion && dialog.open) status.textContent = error.message;
        }
    }

    for (const [kind, form] of Object.entries(inputs)) {
        form.addEventListener('submit', event => {
            event.preventDefault();
            loadList(kind);
        });
        byId(kind + '-previous').addEventListener('click', () => loadList(kind, pages[kind] - 1));
        byId(kind + '-next').addEventListener('click', () => loadList(kind, pages[kind] + 1));
    }
    for (const button of byId('activity-views').querySelectorAll('button')) {
        button.addEventListener('click', () => {
            activityTab = button.dataset.activityTab;
            for (const item of byId('activity-views').querySelectorAll('button')) {
                item.setAttribute('aria-pressed', String(item === button));
            }
            loadList('activity');
        });
    }
    return { clear, loadList, profile, openProject };
}

function formatPmtDate(value) {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(undefined, {
        day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
    }).format(date);
}
