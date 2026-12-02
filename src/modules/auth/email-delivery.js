const nodemailer = require('nodemailer');

function emailDelivery(env = process.env) {
    const from = env.EMAIL_FROM || env.EMAIL_USER;
    if (!env.EMAIL_HOST || !from || !env.PMT_PUBLIC_URL) return null;
    const page = new URL(env.PMT_PUBLIC_URL);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(page.hostname);
    if ((page.protocol !== 'https:' && !(loopback && page.protocol === 'http:')) ||
        page.username || page.password || page.search || page.hash || !page.pathname.endsWith('/pmt/')) {
        throw new Error('PMT_PUBLIC_URL must be the public HTTPS login URL ending in /pmt/.');
    }
    const port = Number(env.EMAIL_PORT || 587);
    const mailer = nodemailer.createTransport({
        host: env.EMAIL_HOST, port, secure: port === 465,
        requireTLS: port !== 465,
        auth: env.EMAIL_USER ? { user: env.EMAIL_USER, pass: env.EMAIL_PASS } : undefined,
        connectionTimeout: 7000, socketTimeout: 12000
    });
    return {
        async send(to, subject, instruction, mode, token) {
            const link = new URL(page);
            link.hash = new URLSearchParams({ mode, token }).toString();
            await mailer.sendMail({ from, to, subject, text: instruction + '\n\n' + link.href });
        }
    };
}

module.exports = emailDelivery;
