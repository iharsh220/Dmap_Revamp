// Signed-out screens: sign in (Email / Employee / SAP tabs), create account, forgot, reset and verify.
import { h, icon } from '../../core/dom.js';
import { api, setSession } from '../../core/api.js';
import { segmented } from '../../core/ui.js';

/** Reads #mode=reset|verify&token=… links from account emails. */
export function emailLinkView() {
    const params = new URLSearchParams(location.hash.slice(1));
    const mode = params.get('mode');
    return ['reset', 'verify'].includes(mode) ? { view: mode, token: params.get('token') || '' } : null;
}

function field(labelText, input, hint) {
    return h('label', { class: 'field' }, h('span', { class: 'field-label' }, labelText, input.required ? h('em', { class: 'req' }, ' *') : null), input, hint);
}

function passwordInput(name, autocomplete, placeholder, extra = {}) {
    const input = h('input', { name, type: 'password', autocomplete, placeholder, required: true, ...extra });
    const toggle = h('button', { type: 'button', class: 'eye', 'aria-label': 'Show password' }, icon('eye'));
    toggle.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        toggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        toggle.replaceChildren(icon(show ? 'eyeOff' : 'eye'));
    });
    return { input, control: h('div', { class: 'input-with-action' }, input, toggle) };
}

function notice(tone = '') { return h('p', { class: 'notice ' + tone, role: tone === 'error' ? 'alert' : 'status', hidden: true }); }
function say(el, text, tone = '') {
    el.textContent = text || '';
    el.hidden = !text;
    el.className = 'notice ' + tone;
}

export function renderAuth(root, { reason = '', view = 'login', token = '', onSignedIn }) {
    const panel = h('div', { class: 'auth-panel' });
    const art = h('aside', { class: 'auth-art', 'aria-hidden': 'true' },
        h('div', { class: 'orb orb-a' }), h('div', { class: 'orb orb-b' }), h('div', { class: 'orb orb-c' }),
        h('div', { class: 'float-stack' },
            ['violet', 'amber', 'lime', 'slate'].map((tone, i) => h('div', { class: 'float-card ' + tone, style: { '--i': i } },
                h('span', { class: 'fc-mark' }, 'D'), h('strong', {}, ['Brief', 'Design', 'Review', 'Deliver'][i]),
                h('small', {}, ['Clear requests', 'Creative teams', 'Approve output', 'On time'][i])))),
        h('div', { class: 'art-copy' }, h('p', {}, 'Product Management'), h('h2', {}, 'Creative work, ', h('em', {}, 'beautifully tracked.'))));
    root.replaceChildren(h('div', { class: 'auth-layout' }, art, h('main', { class: 'auth-main' }, panel)));

    const views = { login, register, forgot, reset, verify };
    function show(name) {
        const next = views[name]();
        next.classList.add('auth-card');
        panel.replaceChildren(next);
        next.querySelector('input:not([type=hidden]), button[type=submit]')?.focus({ preventScroll: true });
    }

    function header(title, text) {
        return [h('a', { class: 'auth-logo', href: '#', onclick: e => { e.preventDefault(); show('login'); } }, h('span', { class: 'logo-mark lg' }, 'D'), h('span', {}, 'Map')),
            h('h1', {}, title), text && h('p', { class: 'auth-sub' }, text)];
    }

    function link(text, target) {
        return h('button', { type: 'button', class: 'link-btn', onclick: () => show(target) }, text);
    }

    function login() {
        const error = notice('error');
        const email = h('input', { name: 'identifier', type: 'email', autocomplete: 'username', placeholder: 'Enter your email', required: true, maxlength: 100 });
        const { input: password, control } = passwordInput('password', 'current-password', 'Enter your password', { maxlength: 256 });
        const submit = h('button', { type: 'submit', class: 'btn primary block lg', disabled: true }, h('span', {}, 'Continue'), icon('arrow'));
        const methods = segmented([['email', 'Email'], ['employee', 'Employee'], ['sap', 'SAP']], 'email', value => {
            if (value !== 'email') {
                say(error, (value === 'sap' ? 'SAP' : 'Employee code') + ' sign-in is not enabled in this workspace yet. Use your work email.', 'info');
                methods.querySelector('[data-value=email]').click();
            }
        }, 'Sign-in method');
        const form = h('form', { class: 'auth-form', novalidate: true },
            ...header('Welcome back!', 'Please log in to your account with'),
            methods,
            field('Work Email', email), h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Password', h('em', { class: 'req' }, ' *')), control),
            h('div', { class: 'row-end' }, link('Forgot password?', 'forgot')),
            error, submit,
            h('p', { class: 'auth-foot' }, 'New to DMap? ', link('Create your account here.', 'register')));
        const sync = () => { submit.disabled = !(email.validity.valid && email.value.trim() && password.value); };
        form.addEventListener('input', sync);
        if (reason) say(error, reason, 'error');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            sync();
            if (submit.disabled) return;
            submit.disabled = true;
            submit.classList.add('loading');
            say(error);
            try {
                const result = await api('auth/login', { method: 'POST', body: { identifier: email.value.trim(), password: password.value, loginType: 'email' } });
                if (!result.accessToken) throw new Error('DMap did not return a session.');
                setSession({ accessToken: result.accessToken, name: result.user?.name, workspace: result.user?.workspace });
                form.classList.add('success');
                setTimeout(onSignedIn, 260);
            } catch (err) {
                say(error, err.message, 'error');
                form.classList.remove('shake');
                void form.offsetWidth;
                form.classList.add('shake');
                submit.disabled = false;
            } finally {
                submit.classList.remove('loading');
            }
        });
        return form;
    }

    function simpleForm({ title, text, endpoint, fields, submitText, extra = () => ({}), validate }) {
        const output = notice();
        const submit = h('button', { type: 'submit', class: 'btn primary block lg' }, submitText);
        const form = h('form', { class: 'auth-form' }, ...header(title, text), ...fields.map(f => f.node), output, submit,
            h('p', { class: 'auth-foot' }, link('Back to sign in', 'login')));
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(form));
            const problem = validate?.(values);
            if (problem) return say(output, problem, 'error');
            submit.disabled = true;
            submit.classList.add('loading');
            say(output);
            try {
                delete values.confirmation;
                const result = await api('auth/' + endpoint, { method: 'POST', body: { ...values, ...extra() } });
                form.reset();
                say(output, result.message || 'Done.', 'success');
                if (['reset-password', 'verify-registration'].includes(endpoint)) return;
            } catch (err) {
                say(output, err.message, 'error');
            } finally {
                submit.classList.remove('loading');
                if (!['reset-password', 'verify-registration'].includes(endpoint) || output.classList.contains('error')) submit.disabled = false;
            }
        });
        return form;
    }

    function register() {
        const pw = passwordInput('password', 'new-password', 'At least 12 characters', { minlength: 12 });
        return simpleForm({
            title: 'Create your account', text: 'Verify your work email to submit your account for approval.', endpoint: 'register', submitText: 'Create account',
            fields: [
                { node: field('Full name', h('input', { name: 'name', autocomplete: 'name', maxlength: 100, required: true, placeholder: 'Your full name' })) },
                { node: field('Work email', h('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: 100, required: true, placeholder: 'name@alembic.co.in' })) },
                { node: h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Password', h('em', { class: 'req' }, ' *')), pw.control, h('small', { class: 'hint' }, 'Use at least 12 characters.')) }
            ]
        });
    }

    function forgot() {
        return simpleForm({
            title: 'Forgot password?', text: 'Enter your work email and we will send you a reset link.', endpoint: 'forgot-password', submitText: 'Send reset link',
            fields: [{ node: field('Work email', h('input', { name: 'email', type: 'email', autocomplete: 'email', maxlength: 100, required: true, placeholder: 'name@alembic.co.in' })) }]
        });
    }

    function reset() {
        const a = passwordInput('password', 'new-password', 'New password', { minlength: 12 });
        const b = passwordInput('confirmation', 'new-password', 'Repeat new password', { minlength: 12 });
        return simpleForm({
            title: 'Reset password', text: 'Choose a new password with at least 12 characters.', endpoint: 'reset-password', submitText: 'Save new password',
            extra: () => ({ token }), validate: values => values.password !== values.confirmation ? 'The passwords must match.' : '',
            fields: [{ node: h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'New password'), a.control) },
                { node: h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Confirm password'), b.control) }]
        });
    }

    function verify() {
        return simpleForm({
            title: 'Verify your work email', text: 'Confirm your email to submit your account for approval.', endpoint: 'verify-registration',
            submitText: 'Verify email', extra: () => ({ token }), fields: []
        });
    }

    show(views[view] ? view : 'login');
}
