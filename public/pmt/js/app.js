// App entry: decides between the signed-out screens and the workspace shell, and wires routes to features.
import { $, h, icon } from './core/dom.js';
import { api, getSession, onSignOut, onServerActivity, endSession, setSession } from './core/api.js';
import { createIdleMonitor } from './core/idle.js';
import { initials } from './core/format.js';
import { initTheme, setTheme, themePreference, themeOptions, onThemeChange } from './core/theme.js';
import { initSpotlight } from './core/effects.js';
import { initPalette } from './core/palette.js';
import { route, fallback, startRouter, navigate, resolve, stopCurrent } from './router.js';
import { renderAuth, emailLinkView } from './features/auth/auth.js';
import { renderProjects } from './features/projects/list.js';
import { renderProjectDetail } from './features/projects/detail.js';
import { renderNewRequest } from './features/projects/new-request.js';
import { renderCompleted } from './features/projects/completed.js';
import { renderTeam } from './features/team/team.js';
import { renderActivity } from './features/activity/activity.js';
import { renderProfile } from './features/profile/profile.js';

const navItems = [
    ['projects', 'Projects', 'projects'],
    ['team', 'My Team', 'team'],
    ['activity', 'Activity', 'activity'],
    ['profile', 'Profile', 'profile']
];
let routerStarted = false;
let firstRender = true;
const baseUrl = new URL('../', location.href);
const workspaceLabels = { pmt: 'PMT workspace', manager: 'Manager workspace', user: 'User workspace' };
const noticeKey = 'dmap.login.notice';

function pageUrl(page, hash = '') {
    const url = new URL(page + '/', baseUrl);
    url.hash = hash;
    return url;
}

function atPage(page) {
    return location.pathname === pageUrl(page).pathname;
}

function goToWorkspace() {
    const workspace = getSession()?.workspace;
    if (!Object.hasOwn(workspaceLabels, workspace)) {
        endSession('DMap could not determine which workspace to open. Sign in again.');
        return;
    }
    if (!atPage(workspace)) {
        location.replace(pageUrl(workspace, workspace === 'pmt' && location.hash.startsWith('#/') ? location.hash : ''));
        return;
    }
    idleMonitor.start(getSession()?.idleTimeoutMs);
    showWorkspace(workspace);
}

function goToLogin(reason = '', hash = '') {
    if (atPage('login')) {
        if (reason) history.replaceState(null, '', location.pathname);
        showAuth(reason);
    } else {
        if (reason) sessionStorage.setItem(noticeKey, reason);
        location.replace(pageUrl('login', hash));
    }
}

initTheme();
initSpotlight();

/** Mount a page into the main view. Uses the View Transitions API when available. */
function mount(section, build) {
    const view = $('#view');
    let cleanup;
    // A page change closes any dialog left open by the previous page.
    document.querySelectorAll('dialog.modal[open]').forEach(dialog => { dialog.close(); dialog.remove(); });
    const swap = () => {
        setActiveNav(section);
        const page = h('div', { class: 'page' });
        view.replaceChildren(page);
        window.scrollTo({ top: 0 });
        cleanup = build(page);
        requestAnimationFrame(() => page.classList.add('in'));
    };
    const animate = !firstRender && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    firstRender = false;
    if (animate) document.startViewTransition(swap);
    else swap();
    return { cleanup: () => cleanup?.() };
}

function setActiveNav(section) {
    for (const link of document.querySelectorAll('[data-nav]')) {
        const active = link.dataset.nav === section;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    const active = $('#nav .active');
    const indicator = $('#nav .nav-indicator');
    if (active && indicator) {
        indicator.style.height = active.offsetHeight + 'px';
        indicator.style.transform = 'translateY(' + active.offsetTop + 'px)';
        indicator.style.opacity = '1';
    }
}

function buildNav() {
    const nav = $('#nav');
    const tabbar = $('#tabbar');
    nav.querySelectorAll('a').forEach(link => link.remove());
    tabbar.replaceChildren();
    for (const [key, text, iconName] of navItems) {
        nav.append(h('a', { href: '#/' + key, class: 'nav-link', dataset: { nav: key } }, icon(iconName), h('span', {}, text)));
        tabbar.append(h('a', { href: '#/' + key, class: 'tab-link', dataset: { nav: key } }, icon(iconName), h('span', {}, text)));
    }
}

const themeIcons = { system: 'monitor', light: 'sun', dark: 'moon' };
function paintThemeButton() {
    const pref = themePreference();
    const button = $('#theme-toggle');
    button.replaceChildren(icon(themeIcons[pref]));
    button.setAttribute('aria-label', 'Theme: ' + themeOptions.find(([key]) => key === pref)[1]);
    $('#theme-menu').replaceChildren(h('div', { class: 'menu-head' }, h('strong', {}, 'Appearance'), h('small', {}, 'System follows your device')),
        ...themeOptions.map(([key, text]) => h('button', { type: 'button', role: 'menuitemradio', 'aria-checked': String(key === pref),
            onclick: () => { setTheme(key); $('#theme-menu').hidden = true; } }, icon(themeIcons[key]), text)));
}

function showWorkspace(workspace) {
    $('#auth').hidden = true;
    $('#auth').replaceChildren();
    $('#app').hidden = false;
    const name = getSession()?.name?.trim() || 'My account';
    $('#account-name').textContent = name;
    $('#account-avatar').textContent = initials(name);
    $('#workspace-label').textContent = workspaceLabels[workspace];
    document.title = workspaceLabels[workspace] + ' · DMap';
    const isPmt = workspace === 'pmt';
    for (const element of document.querySelectorAll('#nav, #tabbar, #open-palette, #account-menu a')) {
        element.hidden = !isPmt;
    }
    for (const link of document.querySelectorAll('#app a.brand')) {
        link.href = isPmt ? '#/projects' : pageUrl(workspace);
    }
    if (!isPmt) {
        $('#view').replaceChildren(h('div', { class: 'page in' },
            h('header', { class: 'page-head' }, h('div', {}, h('h1', {}, workspaceLabels[workspace]), h('p', {}, 'Signed in as ' + name))),
            h('p', { class: 'muted' }, 'This workspace is not available yet.'),
            h('button', { class: 'btn ghost', type: 'button', onclick: signOut }, 'Sign out')));
        return;
    }
    if (!routerStarted) {
        routerStarted = true;
        startRouter();
    } else resolve();
}

function showAuth(reason = '', view = 'login', token = '') {
    idleMonitor.stop();
    stopCurrent();
    $('#app').hidden = true;
    $('#view').replaceChildren();
    const root = $('#auth');
    root.hidden = false;
    const title = { register: 'Create your account', forgot: 'Forgot password', reset: 'Reset password', verify: 'Verify your email' };
    document.title = (title[view] || 'Login') + ' · DMap';
    renderAuth(root, { reason, view, token, onSignedIn: goToWorkspace });
}

async function signOut() {
    const button = $('#sign-out');
    button.disabled = true;
    let reason = '';
    try { await api('auth/logout', { method: 'POST' }); } catch { reason = 'Signed out of this tab. DMap could not confirm server sign-out.'; }
    button.disabled = false;
    endSession(reason);
}

route('/projects', ({ query }) => mount('projects', page => renderProjects(page, query)));
route('/projects/new', () => mount('projects', page => renderNewRequest(page)));
route('/projects/:id', ({ params, query }) => mount('projects', page => renderProjectDetail(page, params.id, query)));
route('/completed', () => mount('profile', page => renderCompleted(page)));
route('/team', ({ query }) => mount('team', page => renderTeam(page, query)));
route('/team/:id', ({ params, query }) => mount('team', page => renderProjectDetail(page, params.id, query, { context: 'team' })));
route('/activity', ({ query }) => mount('activity', page => renderActivity(page, query)));
route('/profile', () => mount('profile', page => renderProfile(page, { signOut })));
fallback(() => navigate('/projects', { replace: true }));

const idleMonitor = createIdleMonitor({
    onHeartbeat: () => api('auth/heartbeat', { method: 'POST', signal: AbortSignal.timeout(10000) }),
    onIdle: async reason => {
        if (!getSession()) return;
        try { await api('auth/logout', { method: 'POST', signal: AbortSignal.timeout(3000) }); } catch {}
        if (getSession()) endSession(reason);
    }
});
onServerActivity(() => idleMonitor.markSynced());
onSignOut(reason => {
    idleMonitor.stop();
    goToLogin(reason);
});

/* ---------- Shell wiring ---------- */
buildNav();
paintThemeButton();
onThemeChange(paintThemeButton);
$('#theme-toggle').addEventListener('click', event => { event.stopPropagation(); $('#account-menu').hidden = true; $('#theme-menu').hidden = !$('#theme-menu').hidden; });
document.addEventListener('click', event => { if (!event.target.closest('#theme-menu')) $('#theme-menu').hidden = true; });
$('#sign-out').addEventListener('click', signOut);
$('.kbar-btn .kbar-icon').replaceWith(icon('search'));

const accountMenu = $('#account-menu');
$('#account-button').addEventListener('click', event => { event.stopPropagation(); $('#theme-menu').hidden = true; accountMenu.hidden = !accountMenu.hidden; });
document.addEventListener('click', event => { if (!event.target.closest('#account-menu')) accountMenu.hidden = true; });
accountMenu.querySelectorAll('[data-close-menu]').forEach(link => link.addEventListener('click', () => { accountMenu.hidden = true; }));

const openPalette = initPalette({
    onOpenProject: id => navigate('/projects/' + id),
    commands: [
        { label: 'New work request', icon: 'plus', shortcut: 'N', keywords: 'create add brief', run: () => navigate('/projects/new') },
        { label: 'Projects · In progress', icon: 'projects', run: () => navigate('/projects?tab=inprogress') },
        { label: 'Projects · Pending', icon: 'clock', run: () => navigate('/projects?tab=pending') },
        { label: 'My Team', icon: 'team', run: () => navigate('/team') },
        { label: 'Activity', icon: 'activity', run: () => navigate('/activity') },
        { label: 'Activity archive', icon: 'archive', run: () => navigate('/activity?tab=archive') },
        { label: 'Completed projects', icon: 'checkCircle', run: () => navigate('/completed') },
        { label: 'Profile', icon: 'profile', run: () => navigate('/profile') },
        { label: 'Theme · System default', icon: 'monitor', keywords: 'theme auto device mode', run: () => setTheme('system') },
        { label: 'Theme · Light', icon: 'sun', keywords: 'theme light mode', run: () => setTheme('light') },
        { label: 'Theme · Dark', icon: 'moon', keywords: 'theme dark mode', run: () => setTheme('dark') },
        { label: 'Sign out', icon: 'logout', keywords: 'logout', run: signOut }
    ]
});
$('#open-palette').addEventListener('click', openPalette);

// "N" opens a new request when not typing.
document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || $('#app').hidden || getSession()?.workspace !== 'pmt') return;
    if (event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
    navigate('/projects/new');
});
window.addEventListener('resize', () => setActiveNav($('#nav .active')?.dataset.nav));

async function initialize() {
    const link = emailLinkView();
    const notice = sessionStorage.getItem(noticeKey) || '';
    sessionStorage.removeItem(noticeKey);
    if (link) {
        if (!atPage('login')) {
            location.replace(pageUrl('login', location.hash));
            return;
        }
        history.replaceState(null, '', location.pathname + location.search);
        showAuth('', link.view, link.token);
    } else if (getSession()?.accessToken) {
        try {
            const { user, idleTimeoutMs } = await api('auth/session', { signal: AbortSignal.timeout(10000) });
            setSession({ ...getSession(), name: user.name, workspace: user.workspace, idleTimeoutMs });
            goToWorkspace();
        } catch (error) {
            if (!error.stale) endSession(error.message);
        }
    } else if (atPage('login') || atPage('register') || atPage('forgot-password')) {
        showAuth(notice, atPage('register') ? 'register' : atPage('forgot-password') ? 'forgot' : 'login');
    } else {
        goToLogin(notice, atPage('pmt') && location.hash.startsWith('#/') ? location.hash : '');
    }
}

initialize();
