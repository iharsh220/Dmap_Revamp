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
    const registrationKey = 'dmap.registration';
    const registrationEmailKey = 'dmap.registration.email';
    const registrationDraftKey = 'dmap.registration.draft';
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

    function authUrl(target) {
        const pages = { login: 'login', register: 'register', forgot: 'forgot-password' };
        const url = new URL('../' + pages[target] + '/', location.href);
        if (location.hash.startsWith('#/')) url.hash = location.hash;
        return url.href;
    }

    function header(title, text) {
        return [h('a', { class: 'auth-logo', href: authUrl('login') }, h('span', { class: 'logo-mark lg' }, 'D'), h('span', {}, 'Map')),
            h('h1', {}, title), text && h('p', { class: 'auth-sub' }, text)];
    }

    function link(text, target) {
        return h('a', { class: 'link-btn', href: authUrl(target) }, text);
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
                setSession({ accessToken: result.accessToken, idleTimeoutMs: result.idleTimeoutMs, name: result.user?.name, workspace: result.user?.workspace });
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
        const saved = sessionStorage.getItem(registrationKey);
        if (saved) return waitForVerification(saved);
        const result = notice();
        const email = h('input', { name: 'email', type: 'email', autocomplete: 'email', required: true, maxlength: 100, placeholder: 'name@alembic.co.in' });
        const submit = h('button', { type: 'submit', class: 'btn primary block lg' }, 'Send verification link');
        const form = h('form', {}, ...header('Create your account', 'Use your @alembic.co.in work email to continue.'),
            field('Work email', email), result, submit, link('Back to sign in', 'login'));
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const address = email.value.trim().toLowerCase();
            if (!address.endsWith('@alembic.co.in')) {
                say(result, 'Only @alembic.co.in email addresses can register.', 'error');
                email.setAttribute('aria-invalid', 'true');
                email.focus();
                return;
            }
            submit.disabled = true;
            say(result);
            try {
                const response = await api('auth/register', { method: 'POST', body: { email: email.value.trim() } });
                sessionStorage.setItem(registrationKey, response.registrationToken);
                sessionStorage.setItem(registrationEmailKey, email.value.trim());
                show('register');
            } catch (error) {
                say(result, error.message, 'error');
                submit.disabled = false;
            }
        });
        email.addEventListener('input', () => {
            if (email.hasAttribute('aria-invalid')) {
                email.removeAttribute('aria-invalid');
                say(result);
            }
        });
        return form;
    }

    function restartRegistration() {
        sessionStorage.removeItem(registrationDraftKey);
        sessionStorage.removeItem(registrationKey);
        show('register');
    }

    function waitForVerification(registrationToken) {
        const result = notice();
        const countdown = h('p', { class: 'auth-sub' }, 'Verification email queued.');
        let expiresAt;
        let expired = false;
        const resend = h('button', { class: 'btn ghost', type: 'button', disabled: true }, 'Resend verification link');
        const container = h('section', {}, ...header('Verification pending', 'Open the link in your work email. Keep this page open to finish registration.'),
            countdown, result, resend, h('button', { class: 'link-btn', type: 'button', onclick: restartRegistration }, 'Use another email'));
        function renderTime() {
            if (!container.isConnected || !expiresAt) return;
            const seconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
            countdown.textContent = 'Link expires in ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
            if (seconds) setTimeout(renderTime, 1000);
        }
        resend.addEventListener('click', async () => {
            const email = sessionStorage.getItem(registrationEmailKey);
            if (!email) return restartRegistration();
            resend.disabled = true;
            try {
                const response = await api('auth/register', { method: 'POST', body: { email } });
                sessionStorage.setItem(registrationKey, response.registrationToken);
                show('register');
            } catch (error) {
                say(result, error.message, 'error');
                resend.disabled = false;
            }
        });
        const schedule = () => setTimeout(check, 2500);
        async function check() {
            if (!container.isConnected || expired) return;
            try {
                const status = await api('auth/registration-status', { background: true, method: 'POST', body: { registrationToken } });
                if (!container.isConnected) return;
                if (!status.verified) {
                    if (!expiresAt && status.expiresAt) {
                        expiresAt = status.expiresAt;
                        renderTime();
                    }
                    return schedule();
                }
                expiresAt = undefined;
                countdown.textContent = '';
                say(result, 'Email verified. Loading your registration details…', 'success');
                const { data } = await api('auth/registration-options', { method: 'POST', body: { registrationToken } });
                if (container.isConnected) container.replaceWith(registrationDetails(registrationToken, data));
            } catch (error) {
                if (!container.isConnected) return;
                if (error.status === 410) {
                    expired = true;
                    expiresAt = undefined;
                    countdown.textContent = '';
                    resend.disabled = false;
                } else {
                    container.append(h('button', { class: 'btn ghost', type: 'button', onclick: event => {
                        event.currentTarget.remove();
                        check();
                    } }, 'Check again'));
                }
                say(result, error.message, 'error');
            }
        }
        setTimeout(check, 0);
        return container;
    }

    function registrationDetails(registrationToken, data) {
        const form = h('form', { class: 'auth-card' });
        const name = h('input', { autocomplete: 'name', required: true, maxlength: 100 });
        const phone = h('input', { type: 'tel', autocomplete: 'tel', required: true, maxlength: 15 });
        const department = h('select', { required: true, 'aria-label': 'Department' });
        const designation = h('select', { required: true, 'aria-label': 'Designation' });
        const locationField = h('select', { required: true, 'aria-label': 'Location' });
        const division = h('select', { required: true, 'aria-label': 'Division' });
        const { input: password, control } = passwordInput('password', 'new-password', 'At least 12 characters', { minlength: 12 });
        const result = notice();
        const submit = h('button', { type: 'submit', class: 'btn primary block lg' }, 'Complete registration');
        function choices(select, placeholder, rows) {
            select.replaceChildren(h('option', { value: '' }, placeholder),
                ...rows.map(row => h('option', { value: row.id }, row.name || row.department_name)));
        }
        function updateDepartment() {
            const id = Number(department.value);
            const allowed = new Set(data.combinations.filter(row => row.department_id === id).map(row => row.designation_id));
            choices(designation, 'Select designation', data.designations.filter(row => allowed.has(row.id)));
            choices(division, 'Select division', data.divisions.filter(row => row.department_id === id));
            division.disabled = !id;
        }
        choices(department, 'Select department', data.departments.filter(row =>
            data.combinations.some(option => option.department_id === row.id) && data.divisions.some(division => division.department_id === row.id)));
        choices(locationField, 'Select location', data.locations);
        const draftFields = { name, phone, department, designation, location: locationField, division };
        let saved;
        try { saved = JSON.parse(sessionStorage.getItem(registrationDraftKey)); } catch { /* Use the empty form. */ }
        const draft = saved?.registrationToken === registrationToken ? saved.fields : null;
        const restore = (key, control) => {
            if (typeof draft?.[key] !== 'string') return;
            if (control.tagName !== 'SELECT' || [...control.options].some(option => option.value === draft[key])) {
                control.value = draft[key];
            }
        };
        restore('department', department);
        updateDepartment();
        for (const [key, control] of Object.entries(draftFields)) {
            if (key !== 'department') restore(key, control);
        }

        function saveDraft() {
            const fields = Object.fromEntries(Object.entries(draftFields).map(([key, control]) => [key, control.value]));
            sessionStorage.setItem(registrationDraftKey, JSON.stringify({ registrationToken, fields }));
        }
        department.addEventListener('change', () => { updateDepartment(); saveDraft(); });
        for (const [key, control] of Object.entries(draftFields)) {
            if (key !== 'department') control.addEventListener(control.tagName === 'SELECT' ? 'change' : 'input', saveDraft);
        }
        form.append(...header('Complete your registration', 'Email verified. Add your work details to activate your account.'),
            field('Full name', name), field('Phone', phone), field('Department', department), field('Designation', designation),
            field('Location', locationField), field('Division', division), h('div', { class: 'field' }, h('span', {}, 'Password'), control), result, submit);
        form.addEventListener('submit', async event => {
            event.preventDefault();
            submit.disabled = true;
            try {
                const response = await api('auth/complete-registration', { method: 'POST', body: {
                    registrationToken, name: name.value.trim(), phone: phone.value.trim(), password: password.value,
                    department_id: Number(department.value), designation_id: Number(designation.value), location_id: Number(locationField.value),
                    division_id: Number(division.value)
                } });
                sessionStorage.removeItem(registrationKey);
                sessionStorage.removeItem(registrationEmailKey);
                sessionStorage.removeItem(registrationDraftKey);
                form.replaceChildren(...header('Registration complete', response.message),
                    h('p', { class: 'auth-foot' }, link('Sign in', 'login')));
            } catch (error) {
                say(result, error.message, 'error');
                submit.disabled = false;
            }
        });
        return form;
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
        const result = notice();
        const container = h('section', {}, ...header('Verifying your email', 'Please wait. We are verifying your email.'), result);
        api('auth/verify-registration', { method: 'POST', body: { token } }).then(() => {
            const timer = h('p', { class: 'auth-sub', role: 'status' });
            const closeButton = h('button', { class: 'btn ghost', type: 'button', hidden: true, onclick: () => window.close() }, 'Close tab');
            container.replaceChildren(...header('Email verified', 'Return to your original registration tab to complete your account.'), timer, closeButton);
            let seconds = 5;
            const tick = () => {
                if (!container.isConnected) return;
                if (seconds > 0) {
                    timer.textContent = 'This tab will close in ' + seconds + (seconds === 1 ? ' second.' : ' seconds.');
                    seconds--;
                    setTimeout(tick, 1000);
                } else {
                    window.close();
                    setTimeout(() => {
                        timer.textContent = 'You can close this tab and return to registration.';
                        closeButton.hidden = false;
                    }, 200);
                }
            };
            tick();
        }).catch(error => {
            say(result, error.message, 'error');
            container.append(link('Back to registration', 'register'));
        });
        return container;
    }

    show(views[view] ? view : 'login');
}
