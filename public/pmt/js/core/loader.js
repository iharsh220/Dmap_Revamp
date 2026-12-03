// Shared request indicator. Foreground requests can also show a blocking screen.
const pending = new Set();
let revealTimer;

function refresh() {
    const bar = document.getElementById('request-progress');
    const dialog = document.getElementById('request-loader');
    if (!bar || !dialog) return;
    bar.hidden = pending.size === 0;
    if (![...pending].some(request => !request.background)) {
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

export function beginLoading({ background = false } = {}) {
    const request = { background };
    pending.add(request);
    refresh();
    return () => {
        if (pending.delete(request)) refresh();
    };
}

document.getElementById('request-loader')?.addEventListener('cancel', event => event.preventDefault());
