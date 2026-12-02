// App entry: decides between the signed-out screens and the workspace shell, and wires routes to features.
import { $, h, icon } from './core/dom.js';
import { api, getSession, onSignOut, endSession } from './core/api.js';
import { initials } from './core/format.js';
import { toast } from './core/ui.js';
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
    const indicator = $('#nav .dock-indicator');
    if (active && indicator) {
        indicator.style.width = active.offsetWidth + 'px';
        indicator.style.transform = 'translateX(' + active.offsetLeft + 'px)';
        indicator.style.opacity = '1';
    }
}

function buildNav() {
    const nav = $('#nav');
    const tabbar = $('#tabbar');
    nav.querySelectorAll('a').forEach(link => link.remove());
    tabbar.replaceChildren();
    for (const [key, text, iconName] of navItems) {
        nav.append(h('a', { href: '#/' + key, class: 'dock-link', dataset: { nav: key } }, icon(iconName), h('span', {}, text)));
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
    if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || $('#app').hidden) return;
    if (event.target.closest('input, textarea, select, [contenteditable], dialog')) return;
    navigate('/projects/new');
});
window.addEventListener('resize', () => setActiveNav($('#nav .active')?.dataset.nav));

const link = emailLinkView();
$('#boot').classList.add('done');
setTimeout(() => $('#boot')?.remove(), 700);
if (link) {
    history.replaceState(null, '', location.pathname + location.search);
    showAuth('', link.view, link.token);
} else if (getSession()?.accessToken) showWorkspace();
else showAuth();
