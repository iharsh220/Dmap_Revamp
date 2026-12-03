const express = require('express');
const bcrypt = require('bcryptjs');
const { randomBytes } = require('node:crypto');
const { loginIpLimit, loginAccountLimit, heartbeatLimit } = require('../../middleware/rate-limits');
const { mountAccountRecovery, digest } = require('./account-recovery');
const recordLogin = require('./login-audit');
const { accountAudit } = require('./account-audit');
const resolveWorkspace = require('./workspace');

const { sessionStore, keyFor, prefix, maxSessions } = require('./sessions');
const dummyHash = bcrypt.hashSync('unused', 10);

function logAuth(action, actorId = null) {
    console.info(JSON.stringify({ event: action, actor_id: actorId, occurred_at: new Date().toISOString() }));
}

function authRoutes(options) {
    const { User, Department, JobRole, LoginAudit, redis } = options;
    const router = express.Router();
    const idleMinutes = options.sessionIdleMinutes || 30;
    const sessions = sessionStore(redis, { idleMinutes });
    const record = accountAudit(options.AccountEvent);
    const accountFields = ['id', 'name', 'department_id', 'job_role_id', 'email_verified_status',
        'account_status', 'lock_until', 'password_expires_at'];

    function accountAccessError(user) {
        const active = user.account_status === 'active' ||
            (user.account_status === 'locked' && user.lock_until && new Date(user.lock_until) <= new Date());
        if (Number(user.email_verified_status) !== 1) return 'Verify your work email before signing in.';
        if (!active) {
            return user.account_status === 'locked'
                ? 'Your account is locked. Try again after the lock expires or contact your administrator.'
                : 'Your account is inactive or awaiting approval. Contact your administrator.';
        }
        // if (user.password_expires_at && !(new Date(user.password_expires_at) > new Date())) {
        //     return 'Your password has expired. Contact your administrator to reset it.';
        // }
        return null;
    }

    async function authenticate(req, res, next) {
        const token = /^Bearer ([a-f0-9]{64})$/.exec(req.get('authorization') || '')?.[1];
        if (!token) return res.status(401).json({ success: false, error: 'Sign in to continue.' });
        const key = keyFor(token);
        const stored = await redis.get(key);
        const session = stored ? JSON.parse(stored) : null;
        const user = session?.id ? await User.findByPk(session.id, { attributes: [...accountFields, 'password'], raw: true }) : null;
        if (!user?.password || session.version !== digest(user.password) || accountAccessError(user)) {
            return res.status(401).json({ success: false, error: 'Your session is no longer active.' });
        }
        const touched = await sessions.touch(key, session, req.get('user-agent'), req.get('x-dmap-background') === '1');
        if (!touched.ok) {
            if (touched.reason === 'idle') {
                logAuth('session_idle_timeout', session.id);
                return res.status(401).json({
                    success: false,
                    code: 'SESSION_IDLE_TIMEOUT',
                    error: 'You were signed out after ' + idleMinutes + ' minutes of inactivity. Sign in again.'
                });
            }
            return res.status(401).json({ success: false, error: 'Your session is no longer active.' });
        }
        delete user.password;
        req.user = user;
        req.sessionKey = key;
        req.sessionVersion = session.version;
        next();
    }

    async function loginStep(step, operation) {
        try {
            return await operation();
        } catch (cause) {
            const error = new Error('Sign-in service failed.', { cause });
            error.operation = step;
            throw error;
        }
    }

    router.post('/login', loginIpLimit, loginAccountLimit, async (req, res) => {
        const { identifier, password } = req.body ?? {};
        if (typeof identifier !== 'string' || !identifier.trim() || identifier.length > 100 ||
            typeof password !== 'string' || !password || Buffer.byteLength(password) > 256) {
            return res.status(400).json({ success: false, error: 'Enter a valid work email and password.' });
        }
        const matches = await loginStep('login.account_lookup', () => User.findAll({
            attributes: [...accountFields, 'password'], where: { email: identifier.trim() },
            limit: 2, raw: true
        }));
        const [user] = matches;
        const valid = await loginStep('login.password_check', () =>
            bcrypt.compare(password, user?.password || dummyHash));
        if (matches.length !== 1 || !user.password || !valid) {
            await loginStep('login.audit_write', () =>
                recordLogin(LoginAudit, req, 'invalid_credentials', matches.length === 1 ? user.id : null));
            logAuth('sign_in_rejected');
            const error = matches.length === 0 ? 'This email is not registered with D-Map.'
                : matches.length === 1 ? 'Incorrect password. Please try again.'
                    : 'Could not sign in with this email. Contact your D-Map administrator.';
            return res.status(401).json({ success: false, error });
        }
        const accessError = accountAccessError(user);
        if (accessError) {
            await loginStep('login.audit_write', () => recordLogin(LoginAudit, req, 'account_denied', user.id));
            logAuth('workspace_access_denied', user.id);
            return res.status(403).json({ success: false, error: accessError });
        }
        const workspace = await loginStep('login.workspace_lookup', () => resolveWorkspace(user, { Department, JobRole }));
        const accessToken = randomBytes(32).toString('hex');
        const sessionKey = keyFor(accessToken);
        const created = await loginStep('login.session_write', () =>
            sessions.create(sessionKey, { id: user.id, version: digest(user.password) }, req.get('user-agent')));
        if (!created) {
            await loginStep('login.audit_write', () => recordLogin(LoginAudit, req, 'account_denied', user.id));
            logAuth('session_limit_reached', user.id);
            return res.status(409).json({
                success: false,
                code: 'SESSION_LIMIT_REACHED',
                error: 'You already have ' + maxSessions + ' active sessions. On a signed-in device, go to Profile → Sign-in and security and remove a session, then try again.'
            });
        }
        try {
            await loginStep('login.audit_write', () => recordLogin(LoginAudit, req, 'success', user.id));
        } catch (error) {
            await sessions.remove(user.id, sessionKey).catch(() => console.error('Could not remove unused sign-in session.'));
            throw error;
        }
        logAuth('signed_in', user.id);
        res.json({ success: true, accessToken, idleTimeoutMs: sessions.idleTimeoutMs, user: { name: user.name, workspace } });
    });

    router.get('/session', authenticate, async (req, res) => {
        const workspace = await resolveWorkspace(req.user, { Department, JobRole });
        res.json({ success: true, idleTimeoutMs: sessions.idleTimeoutMs, user: { name: req.user.name, workspace } });
    });

    router.post('/heartbeat', authenticate, heartbeatLimit, (_req, res) => {
        res.json({ success: true, idleTimeoutMs: sessions.idleTimeoutMs });
    });

    router.get('/sessions', authenticate, async (req, res) => {
        const data = await sessions.list(req.user.id, req.sessionKey, req.sessionVersion);
        res.json({ success: true, data });
    });

    router.delete('/sessions/:id', authenticate, async (req, res) => {
        if (!/^[a-f0-9]{64}$/.test(req.params.id)) return res.status(404).json({ success: false, error: 'Session not found.' });
        const key = prefix + req.params.id;
        if (key === req.sessionKey) return res.status(409).json({ success: false, error: 'Use Sign out to end this session.' });
        if (!await sessions.remove(req.user.id, key, true)) return res.status(404).json({ success: false, error: 'Session not found or already ended.' });
        await record(req, 'session_removed', 'success', { userId: req.user.id });
        res.json({ success: true });
    });

    router.post('/logout', authenticate, async (req, res) => {
        await sessions.remove(req.user.id, req.sessionKey);
        await record(req, 'logout', 'success', { userId: req.user.id });
        logAuth('signed_out', req.user.id);
        res.json({ success: true });
    });

    mountAccountRecovery(router, { ...options, logAuth, record });
    return { router, authenticate };
}

module.exports = authRoutes;
