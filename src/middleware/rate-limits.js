const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const userOrIpKey = req => (req.user?.id ? 'user:' + req.user.id : ipKeyGenerator(req.ip));

function createLimiter({ windowMs, limit, message, keyGenerator, skip }) {
    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        keyGenerator,
        skip,
        message: { success: false, error: message }
    });
}

// Global per-IP ceiling across all /api routes to block scraping and request floods.
const apiGlobalLimit = createLimiter({
    windowMs: 60 * 1000,
    limit: 120,
    message: 'Too many requests. Please slow down and try again shortly.'
});

// Per-IP and per-account sign-in brute-force protection.
const loginIpLimit = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: 'Too many sign-in attempts. Try again later.'
});

const loginAccountLimit = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: req => {
        const identifier = typeof req.body?.identifier === 'string'
            ? req.body.identifier.trim().toLowerCase().slice(0, 100)
            : '';
        return ipKeyGenerator(req.ip) + ':' + (identifier || 'unknown');
    },
    message: 'Too many sign-in attempts for this account. Try again later.'
});

const heartbeatLimit = createLimiter({
    windowMs: 60 * 1000,
    limit: 15,
    keyGenerator: userOrIpKey,
    message: 'Too many activity updates. Try again shortly.'
});

// Per-user ceiling on state-changing API requests (POST, PUT, PATCH, DELETE).
const writeLimit = createLimiter({
    windowMs: 60 * 1000,
    limit: 30,
    keyGenerator: userOrIpKey,
    skip: req => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
    message: 'Too many changes submitted. Please wait a moment and try again.'
});

// Stricter ceiling on multipart file uploads / request creation.
const uploadLimit = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: userOrIpKey,
    message: 'Too many work requests submitted. Please wait a few minutes before submitting another.'
});

module.exports = {
    apiGlobalLimit,
    loginIpLimit,
    loginAccountLimit,
    heartbeatLimit,
    writeLimit,
    uploadLimit
};
