// App entry: decides between the signed-out screens and the workspace shell, and wires routes to features.
import { $, h, icon } from './core/dom.js';
import { api, getSession, onSignOut, endSession } from './core/api.js';
import { initials } from './core/format.js';
import { toast } from './core/ui.js';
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

/** Mount a page into the main view with an enter transition. Returns the page element. */
function mount(section, build) {
    const view = $('#view');
    setActiveNav(section);
    const page = h('div', { class: 'page' });
    view.replaceChildren(page);
    view.scrollTo?.(0, 0);
    window.scrollTo(0, 0);
    const cleanup = build(page);
    requestAnimationFrame(() => page.classList.add('in'));
    return { cleanup };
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
        indicator.style.transform = 'translateY(' + active.offsetTop + 'px)';
        indicator.style.height = active.offsetHeight + 'px';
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

function showWorkspace() {
    $('#auth').hidden = true;
    $('#auth').replaceChildren();
    $('#app').hidden = false;
    const name = getSession()?.name?.trim() || 'My account';
    $('#account-name').textContent = name;
    $('#account-avatar').textContent = initials(name);
    if (!routerStarted) {
        routerStarted = true;
        startRouter();
    } else resolve();
}

function showAuth(reason = '', view = 'login', token = '') {
    stopCurrent();
    $('#app').hidden = true;
    $('#view').replaceChildren();
    const root = $('#auth');
    root.hidden = false;
    renderAuth(root, { reason, view, token, onSignedIn: () => {
        if (!location.hash || location.hash === '#') history.replaceState(null, '', '#/projects?tab=inprogress');
        showWorkspace();
    } });
}

async function signOut() {
    const button = $('#sign-out');
    button.disabled = true;
    let reason = '';
    try { await api('auth/logout', { method: 'POST' }); } catch { reason = 'Signed out of this tab. DMap could not confirm server sign-out.'; }
    button.disabled = false;
    endSession(reason);
}

export const workspace = { signOut };

route('/projects', ({ query }) => mount('projects', page => renderProjects(page, query)));
route('/projects/new', () => mount('projects', page => renderNewRequest(page)));
route('/projects/:id', ({ params, query }) => mount('projects', page => renderProjectDetail(page, params.id, query)));
route('/completed', () => mount('profile', page => renderCompleted(page)));
route('/team', ({ query }) => mount('team', page => renderTeam(page, query)));
route('/team/:id', ({ params, query }) => mount('team', page => renderProjectDetail(page, params.id, query, { context: 'team' })));
route('/activity', ({ query }) => mount('activity', page => renderActivity(page, query)));
route('/profile', () => mount('profile', page => renderProfile(page, { signOut })));
fallback(() => navigate('/projects', { replace: true }));

onSignOut(reason => {
    if (reason) toast(reason, 'error');
    history.replaceState(null, '', location.pathname + location.search);
    showAuth(reason);
});

buildNav();
$('#sign-out').append(icon('logout'));
$('#sign-out').addEventListener('click', signOut);
window.addEventListener('resize', () => setActiveNav($('#nav .active')?.dataset.nav));

const link = emailLinkView();
$('#boot').classList.add('done');
setTimeout(() => $('#boot')?.remove(), 600);
if (link) {
    history.replaceState(null, '', location.pathname + location.search);
    showAuth('', link.view, link.token);
} else if (getSession()?.accessToken) showWorkspace();
else showAuth();
