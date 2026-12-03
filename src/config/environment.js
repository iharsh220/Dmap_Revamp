require('dotenv').config({ quiet: true });
const { isIP } = require('node:net');

function readEnvironment(env = process.env) {
    const { DB_HOST, DB_NAME, DB_USER, DB_PASSWORD, REDIS_URL, REDIS_HOST, REDIS_PASSWORD } = env;
    const required = Object.entries({ DB_HOST, DB_NAME, DB_USER }).filter(([, value]) => !value).map(([key]) => key);
    if (!REDIS_URL && !REDIS_HOST) required.push('REDIS_URL or REDIS_HOST');
    if (required.length) throw new Error('Missing configuration: ' + required.join(', '));
    const integer = (name, fallback, max = 65535) => {
        const value = Number(env[name] || fallback);
        if (!Number.isInteger(value) || value < 1 || value > max) throw new Error('Invalid ' + name);
        return value;
    };
    const configuredBase = (env.BASE_ROUTE ?? '/digilabs/dmap').trim().replace(/\/+$/, '');
    if (configuredBase && !/^\/(?:[\w-]+\/)*[\w-]+$/.test(configuredBase)) throw new Error('Invalid BASE_ROUTE');
    const uiPrefix = configuredBase.replace(/\/api$/, '');
    const trustedProxies = (env.TRUST_PROXY_CIDRS || '').split(',').map(value => value.trim()).filter(Boolean);
    for (const proxy of trustedProxies) {
        const [address, bits, extra] = proxy.split('/');
        const version = isIP(address);
        if (!version || extra !== undefined ||
            (bits !== undefined && (!/^\d+$/.test(bits) || Number(bits) > (version === 4 ? 32 : 128) || Number(bits) === 0))) {
            throw new Error('TRUST_PROXY_CIDRS must contain specific proxy IPs or CIDRs.');
        }
    }
    return {
        trustedProxies,
        port: integer('PORT', 1007), uiPrefix, apiPrefix: uiPrefix + '/api',
        database: { host: DB_HOST, port: integer('DB_PORT', 3306), name: DB_NAME, user: DB_USER, password: DB_PASSWORD },
        redis: REDIS_URL ? { url: REDIS_URL } : { password: REDIS_PASSWORD, socket: { host: REDIS_HOST, port: integer('REDIS_PORT', 6379) } },
        uploadDir: env.UPLOAD_DIR || 'storage/request-files',
        legacyUploadDir: env.LEGACY_UPLOAD_DIR,
        sessionIdleMinutes: integer('SESSION_IDLE_MINUTES', 30, 1440)
    };
}

module.exports = readEnvironment;
