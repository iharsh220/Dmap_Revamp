const bcrypt = require('bcryptjs');
const { createHash, randomBytes } = require('node:crypto');
const { rateLimit } = require('express-rate-limit');

const digest = value => createHash('sha256').update(value).digest('hex');
const tokenKey = (kind, token) => 'dmap:auth:' + kind + ':' + digest(token);
const newToken = () => randomBytes(32).toString('hex');
const emailMessage = 'If the address is eligible, look for an email from DMap.';
const invalidLink = 'This link is invalid or expired. Request a new email.';
const normalizeEmail = email => typeof email === 'string' ? email.trim().toLowerCase() : '';
const validEmail = email => email.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = password => typeof password === 'string' && password.length >= 12 && Buffer.byteLength(password) <= 72;

function mountAccountRecovery(router, { User, redis, delivery, logAuth }) {
    const emailLimit = rateLimit({
        windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false,
        message: { success: false, error: 'Too many attempts. Please try again later.' }
    });
    const tokenLimit = rateLimit({
        windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false,
        message: { success: false, error: 'Too many attempts. Please try again later.' }
    });
    const reject = (res, error, status = 400) => res.status(status).json({ success: false, error });
    const findAccounts = (email, attributes) => User.findAll({ attributes, where: { email }, limit: 2, raw: true });

    async function sendLink(kind, email, payload, title, instruction) {
        const token = newToken();
        const key = tokenKey(kind, token);
        await redis.set(key, JSON.stringify(payload), { EX: kind === 'reset' ? 1800 : 3600 });
        try {
            await delivery.send(email, title, instruction, kind, token);
        } catch (error) {
            await redis.del(key);
            throw error;
        }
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

    router.post('/register', emailLimit, async (req, res) => {
        if (!delivery) return reject(res, 'Account email delivery is currently unavailable.', 503);
        const { name, email: rawEmail, password } = req.body ?? {};
        const email = normalizeEmail(rawEmail);
        if (!validEmail(email) || typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !validPassword(password)) {
            return reject(res, 'Enter your name, work email, and a password of at least 12 characters and at most 72 bytes.');
        }
        if (!(await findAccounts(email, ['id'])).length) {
            await sendLink('verify', email, { name: name.trim(), email, password: await bcrypt.hash(password, 12) },
                'Verify your DMap account', 'Verify your email to send your account for approval.');
        }
        res.json({ success: true, message: emailMessage });
    });

    router.post('/verify-registration', tokenLimit, async (req, res) => {
        const registration = await consume('verify', req.body?.token);
        if (!registration) return reject(res, invalidLink);
        const key = 'dmap:auth:registration:' + digest(registration.email);
        const lock = newToken();
        if (!(await redis.set(key, lock, { NX: true, EX: 60 }))) {
            return reject(res, 'Verification is already in progress.', 409);
        }
        try {
            if (!(await findAccounts(registration.email, ['id'])).length) {
                const user = await User.create({ ...registration, email_verified_status: 1, account_status: 'pending' });
                logAuth('registration_verified', user.id);
            }
        } finally {
            await redis.eval("if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end return 0",
                { keys: [key], arguments: [lock] });
        }
        res.json({ success: true, message: 'Your email was confirmed. Your account will be available after approval.' });
    });

    router.post('/forgot-password', emailLimit, async (req, res) => {
        if (!delivery) return reject(res, 'Password reset email is currently unavailable.', 503);
        const email = normalizeEmail(req.body?.email);
        if (!validEmail(email)) return reject(res, 'Enter a valid work email.');
        const matches = await findAccounts(email, ['id', 'password', 'account_status', 'email_verified_status']);
        const [user] = matches;
        if (matches.length === 1 && canReset(user)) {
            await sendLink('reset', email, { id: user.id, version: digest(user.password) },
                'Reset your DMap password', 'Open this link within 30 minutes to choose a new password.');
        }
        res.json({ success: true, message: emailMessage });
    });

    router.post('/reset-password', tokenLimit, async (req, res) => {
        const { token, password } = req.body ?? {};
        if (!validPassword(password)) return reject(res, 'Use at least 12 characters and at most 72 bytes for your password.');
        const reset = await consume('reset', token);
        if (!reset) return reject(res, invalidLink);
        const user = await User.findByPk(reset.id, {
            attributes: ['id', 'password', 'account_status', 'email_verified_status'], raw: true
        });
        if (!canReset(user) || reset.version !== digest(user.password)) return reject(res, invalidLink);
        const [changed] = await User.update({
            password: await bcrypt.hash(password, 12), password_expires_at: null
        }, { where: { id: user.id, password: user.password, account_status: user.account_status, email_verified_status: 1 } });
        if (!changed) return reject(res, invalidLink);
        logAuth('password_reset', user.id);
        res.json({ success: true, message: 'Password updated. Return to sign in.' });
    });
}

module.exports = { mountAccountRecovery, digest };
