// Shared request indicator. Foreground requests can also show a blocking screen.
const pending = new Set();
let revealTimer;

const labels = {
    'POST auth/login': 'Signing in…',
    'POST auth/logout': 'Signing out…',
    'GET auth/session': 'Checking your session…',
    'GET auth/sessions': 'Loading signed-in devices…',
    'POST auth/register': 'Sending verification email…',
    'POST auth/forgot-password': 'Sending password reset email…',
    'POST auth/reset-password': 'Updating your password…',
    'POST auth/verify-registration': 'Verifying your email…',
    'POST auth/registration-status': 'Checking email verification…',
    'POST auth/registration-options': 'Loading registration options…',
    'POST auth/complete-registration': 'Creating your account…',
    'GET work-requests/my-requests': 'Loading projects…',
    'GET workspace/team-projects': 'Loading team projects…',
    'GET workspace/projects/:id': 'Loading project details…',
    'GET workspace/projects/:id/files/:id/preview': 'Opening file preview…',
    'POST workspace/projects/:id/review': 'Saving your review…',
    'GET workspace/profile': 'Loading your profile…',
    'GET workspace/profile/stand-in': 'Loading your stand-in…',
    'GET workspace/profile/stand-in/options': 'Loading eligible colleagues…',
    'PUT workspace/profile/stand-in': 'Saving your stand-in…',
    'DELETE workspace/profile/stand-in': 'Ending delegation…',
    'GET workspace/delegated-reviews': 'Loading assigned reviews…',
    'GET workspace/activities': 'Loading activities…',
    'POST workspace/activities': 'Creating activity…',
    'PATCH workspace/activities/:id': 'Updating activity…',
    'GET request-types': 'Loading request types…',
    'GET work-requests/project-types': 'Loading project types…',
    'GET work-requests/about-project-options': 'Loading brief options…',
    'POST work-requests': 'Submitting your work request…'
};

const projectListLabels = {
    completed: 'Loading completed projects…',
    inprogress: 'Loading in-progress projects…',
    pending: 'Loading pending requests…'
};

export function loadingMessage(endpoint, method = 'GET') {
    const url = new URL(endpoint, 'https://dmap.invalid/');
    const route = url.pathname.replace(/^\//, '').replace(/\/\d+(?=\/|$)/g, '/:id');
    const action = method.toUpperCase();
    if (action === 'DELETE' && route.startsWith('auth/sessions/')) return 'Removing device session…';
    if (action === 'GET' && route === 'work-requests/my-requests') {
        const tab = url.searchParams.get('tab');
        if (Object.hasOwn(projectListLabels, tab)) return projectListLabels[tab];
    }
    return labels[action + ' ' + route] || (action === 'GET' ? 'Loading data…' : 'Saving changes…');
}

function refresh() {
    const bar = document.getElementById('request-progress');
    const dialog = document.getElementById('request-loader');
    if (!bar || !dialog) return;
    bar.hidden = pending.size === 0;
    const foreground = [...pending].find(request => !request.background);
    const visible = foreground || pending.values().next().value;
    if (visible) bar.setAttribute('aria-label', visible.message);
    if (foreground) document.getElementById('request-loader-label').textContent = foreground.message;
    if (!foreground) {
        clearTimeout(revealTimer);
        revealTimer = undefined;
        if (dialog.open) dialog.close();
    } else if (!dialog.open && revealTimer === undefined) {
        revealTimer = setTimeout(() => {
            revealTimer = undefined;
            dialog.showModal();
        }, 160);
    }
}

export function beginLoading({ background = false, message = 'Loading data…' } = {}) {
    const request = { background, message };
    pending.add(request);
    refresh();
    return () => {
        if (pending.delete(request)) refresh();
    };
}

document.getElementById('request-loader')?.addEventListener('cancel', event => event.preventDefault());
