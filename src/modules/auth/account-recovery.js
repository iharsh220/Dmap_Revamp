const { requestIp } = require('./account-audit');
const registrationRoutes = require('./registration');
const bcrypt = require('bcryptjs');
const { createHash, randomBytes, randomUUID } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');

const digest = value => createHash('sha256').update(value).digest('hex');
const tokenKey = (kind, token) => 'dmap:auth:' + kind + ':' + digest(token);
const newToken = () => randomBytes(32).toString('hex');
const emailMessage = 'Password reset email queued. Check your inbox and spam folder shortly.';
const invalidLink = 'This link is invalid or expired. Request a new email.';
const normalizeEmail = email => typeof email === 'string' ? email.trim().toLowerCase() : '';
const validEmail = email => email.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = password => typeof password === 'string' && password.length >= 12 && Buffer.byteLength(password) <= 72;

function mountAccountRecovery(router, options) {
    const { User, redis, delivery, logAuth, record } = options;
    const emailLimit = rateLimit({
        windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false,
        message: { success: false, error: 'Too many attempts. Please try again later.' }
    });
    const tokenLimit = rateLimit({
        windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
        message: { success: false, error: 'Too many attempts. Please try again later.' }
    });
    const unavailable = (res, error) => res.status(503).json({ success: false, code: 'EMAIL_UNAVAILABLE', error });
    const reject = (res, error, status = 400) => res.status(status).json({ success: false, error });
    const findAccounts = (email, attributes) => User.findAll({ attributes, where: { email }, limit: 2, raw: true });

    async function enqueueEmail(req, action, audit, email) {
        await delivery.enqueue({ ...email, audit: { ...audit, action, ip: requestIp(req) } });
    }

    async function sendLink(req, action, audit, kind, to, payload, subject, instruction, ttl = 1800) {
        const token = newToken();
        await enqueueEmail(req, action, audit, {
            to, subject, instruction, mode: kind, token,
            link: { key: tokenKey(kind, token), payload, ttl }
        });
    }

    async function consume(kind, token) {
        if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
        const value = await redis.getDel(tokenKey(kind, token));
        return value ? JSON.parse(value) : null;
    }

    function canReset(user) {
        return user && Number(user.email_verified_status) === 1 &&
            ['active', 'locked'].includes(user.account_status) && user.password;
    }

    registrationRoutes(router, { ...options, digest, newToken, sendLink, enqueueEmail, consume,
        emailLimit, tokenLimit, unavailable, reject, validEmail, normalizeEmail, validPassword });

    router.post('/forgot-password', emailLimit, async (req, res) => {
        if (!delivery) {
            await record(req, 'password_reset_email', 'skipped');
            return unavailable(res, 'Password reset email is currently unavailable. Contact your DMap administrator.');
        }
        const email = normalizeEmail(req.body?.email);
        if (!validEmail(email)) {
            await record(req, 'password_reset_email', 'rejected');
            return reject(res, 'Enter a valid work email.');
        }
        const matches = await findAccounts(email, ['id', 'password', 'account_status', 'email_verified_status']);
        const [user] = matches;
        const flowId = randomUUID();
        const audit = { flowId, userId: matches.length === 1 ? user.id : null };
        await record(req, 'password_reset_email', 'requested', audit);
        if (matches.length === 0) {
            await record(req, 'password_reset_email', 'rejected', audit);
            return reject(res, 'This email is not registered with D-Map.', 404);
        }
        if (matches.length !== 1 || !canReset(user)) {
            await record(req, 'password_reset_email', 'rejected', audit);
            return reject(res, 'Password reset is unavailable for this account. Contact your D-Map administrator.', 403);
        }
        try {
            await sendLink(req, 'password_reset_email', audit, 'reset', email, { id: user.id, version: digest(user.password), flowId },
                'Reset your DMap password', 'Open this link within 30 minutes to choose a new password.');
        } catch {
            await record(req, 'password_reset_email', 'failed', audit);
            return unavailable(res, 'Could not queue the password reset email. Please try again later.');
        }
        res.status(202).json({ success: true, message: emailMessage });
    });

    router.post('/reset-password', tokenLimit, async (req, res) => {
        const { token, password } = req.body ?? {};
        if (!validPassword(password)) return reject(res, 'Use at least 12 characters and at most 72 bytes for your password.');
        const reset = await consume('reset', token);
        if (!reset) {
            await record(req, 'password_reset', 'rejected');
            return reject(res, invalidLink);
        }
        const user = await User.findByPk(reset.id, {
            attributes: ['id', 'password', 'account_status', 'email_verified_status'], raw: true
        });
        const audit = { flowId: reset.flowId, userId: user?.id };
        if (!canReset(user) || reset.version !== digest(user.password)) {
            await record(req, 'password_reset', 'rejected', audit);
            return reject(res, invalidLink);
        }
        const nextPassword = await bcrypt.hash(password, 12);
        const changed = await User.sequelize.transaction(async transaction => {
            const [count] = await User.update({ password: nextPassword, password_expires_at: null }, {
                where: { id: user.id, password: user.password, account_status: user.account_status, email_verified_status: 1 }, transaction
            });
            await record(req, 'password_reset', count ? 'success' : 'rejected', { ...audit, transaction });
            return count;
        });
        if (!changed) return reject(res, invalidLink);
        logAuth('password_reset', user.id);
        res.json({ success: true, message: 'Password updated. Return to sign in.' });
    });
}

module.exports = { mountAccountRecovery, digest };
