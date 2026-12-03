const nodemailer = require('nodemailer');
const fs = require('node:fs');
const path = require('node:path');

const welcomeFields = {
    name: 'Full name', email: 'Work email', phone: 'Phone', department: 'Department',
    designation: 'Designation', location: 'Location', division: 'Division'
};
const templateFiles = { verify: 'verify-registration.html', reset: 'reset-password.html', welcome: 'welcome.html' };

function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function emailDelivery(env = process.env) {
    const from = env.EMAIL_FROM || env.EMAIL_USER;
    const publicUrl = env.DMAP_LOGIN_URL || env.PMT_PUBLIC_URL;
    if (!env.EMAIL_HOST || !from || !publicUrl) return null;
    const page = new URL(publicUrl);
    if (!env.DMAP_LOGIN_URL && page.pathname.endsWith('/pmt/')) {
        page.pathname = page.pathname.slice(0, -'/pmt/'.length) + '/login/';
    }
    page.pathname = page.pathname.replace(/\/api\/login\/$/, '/login/');
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(page.hostname);
    if ((page.protocol !== 'https:' && !(loopback && page.protocol === 'http:')) ||
        page.username || page.password || page.search || page.hash || !page.pathname.endsWith('/login/')) {
        throw new Error('DMAP_LOGIN_URL must be the public HTTPS login URL ending in /login/.');
    }
    const sender = { name: env.EMAIL_FROM_NAME?.trim() || 'D-Map Alerts', address: from };
    const templateDir = path.join(__dirname, 'templates');
    const layout = fs.readFileSync(path.join(templateDir, 'layout.html'), 'utf8');
    const templates = Object.fromEntries(Object.entries(templateFiles).map(([mode, file]) =>
        [mode, layout.replace('{{content}}', () => fs.readFileSync(path.join(templateDir, file), 'utf8'))]));
    const attachments = [
        { filename: 'alembic-logo.jpg', cid: 'alembic-logo@dmap' },
        { filename: 'mail-banner.jpg', cid: 'mail-banner@dmap' }
    ].map(asset => ({
        ...asset, contentType: 'image/jpeg', contentDisposition: 'inline',
        content: fs.readFileSync(path.join(templateDir, 'assets', asset.filename))
    }));
    const port = Number(env.EMAIL_PORT || 587);
    const mailer = nodemailer.createTransport({
        host: env.EMAIL_HOST, port, secure: port === 465,
        pool: true, maxConnections: 2,
        requireTLS: port !== 465,
        auth: env.EMAIL_USER ? { user: env.EMAIL_USER, pass: env.EMAIL_PASS } : undefined,
        connectionTimeout: 7000, socketTimeout: 12000
    });
    return {
        close: () => mailer.close(),
        async send(to, subject, instruction, mode, token, profile = {}) {
            const link = new URL(page);
            if (mode !== 'welcome') link.hash = new URLSearchParams({ mode, token }).toString();
            if (!Object.hasOwn(templates, mode)) throw new Error('Unsupported account email template.');
            const details = Object.fromEntries(Object.keys(welcomeFields).map(key => [key, profile[key] || '']));
            const summary = mode === 'welcome' ? '\n\nYour registration details\n' +
                Object.entries(welcomeFields).map(([key, label]) => label + ': ' + details[key]).join('\n') : '';
            const values = { subject, actionUrl: link.href, ...details };
            const html = templates[mode].replace(/{{(\w+)}}/g, (_match, key) => escapeHtml(values[key] ?? ''));
            await mailer.sendMail({
                from: sender, to, subject, html, attachments,
                text: instruction + summary + '\n\n' + link.href + '\n\nIf you did not request this email, you can ignore it.'
            });
        }
    };
}

module.exports = emailDelivery;
