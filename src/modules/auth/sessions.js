const { createHash } = require('node:crypto');

const maxSessions = 5;
const ttlSeconds = 8 * 60 * 60;
const defaultIdleMinutes = 30;
const prefix = 'dmap:session:';
const keyFor = token => prefix + createHash('sha256').update(token).digest('hex');
const indexFor = userId => 'dmap:user-sessions:' + userId;
const sessionId = key => key.slice(prefix.length);

// Redis evaluates the capacity check and the write together across app instances.
const registerSession = `
    local time = redis.call('TIME')
    local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
    local ttl = tonumber(ARGV[6])
    if ARGV[7] == 'legacy' then
        ttl = redis.call('PTTL', KEYS[1])
        if ttl <= 0 then return 0 end
    end

    local index = KEYS[2]
    redis.call('ZREMRANGEBYSCORE', index, '-inf', now)
    local count = 0
    for _, id in ipairs(redis.call('ZRANGE', index, 0, -1)) do
        local raw = redis.call('GET', ARGV[1] .. id)
        local valid, entry = pcall(cjson.decode, raw or 'null')
        if valid and type(entry) == 'table' and entry.id == tonumber(ARGV[3]) and entry.version == ARGV[4] then
            if id ~= ARGV[2] then count = count + 1 end
        else
            redis.call('ZREM', index, id)
        end
    end
    if count >= tonumber(ARGV[5]) then return 0 end

    redis.call('SET', KEYS[1], ARGV[8], 'PX', ttl)
    redis.call('ZADD', index, now + ttl, ARGV[2])
    redis.call('PEXPIRE', index, tonumber(ARGV[6]) + 1000)
    return 1
`;

function deviceLabel(agent = '') {
    const browser = /Edg(?:A|iOS)?\//i.test(agent) ? 'Edge'
        : /OPR\/|Opera/i.test(agent) ? 'Opera'
        : /SamsungBrowser\//i.test(agent) ? 'Samsung Internet'
        : /Firefox\/|FxiOS\//i.test(agent) ? 'Firefox'
        : /Chrom(?:e|ium)\/|CriOS\//i.test(agent) ? 'Chrome'
        : /Safari\//i.test(agent) ? 'Safari' : null;
    const platform = /iPhone/i.test(agent) ? 'iPhone'
        : /iPad/i.test(agent) || (/Macintosh/i.test(agent) && /Mobile\//i.test(agent)) ? 'iPad'
        : /Android/i.test(agent) ? 'Android'
        : /Windows/i.test(agent) ? 'Windows'
        : /CrOS/i.test(agent) ? 'ChromeOS'
        : /Macintosh|Mac OS X/i.test(agent) ? 'Mac'
        : /Linux/i.test(agent) ? 'Linux' : null;
    return [browser, platform].filter(Boolean).join(' on ') || 'Unknown device';
}

function sessionStore(redis, { idleMinutes = defaultIdleMinutes } = {}) {
    const idleTimeoutMs = idleMinutes * 60 * 1000;

    async function register(key, account, mode) {
        return await redis.eval(registerSession, {
            keys: [key, indexFor(account.id)],
            arguments: [prefix, sessionId(key), String(account.id), account.version, String(maxSessions),
                String(ttlSeconds * 1000), mode, JSON.stringify(account)]
        }) === 1;
    }

    function create(key, account, userAgent) {
        const signedInAt = new Date().toISOString();
        return register(key, { ...account, signedInAt, lastActiveAt: signedInAt, device: deviceLabel(userAgent) }, 'new');
    }

    async function touch(key, session, userAgent, background) {
        const now = Date.now();
        const lastActiveMs = Date.parse(session.lastActiveAt || session.signedInAt || '');
        if (!Number.isFinite(lastActiveMs) || now - lastActiveMs >= idleTimeoutMs) {
            await remove(session.id, key);
            return { ok: false, reason: 'idle' };
        }
        if (session.device && (background || now - lastActiveMs < 60000)) return { ok: true };
        session.lastActiveAt = new Date(now).toISOString();
        if (!session.device) {
            session.device = deviceLabel(userAgent);
            return { ok: await register(key, session, 'legacy') };
        }
        const saved = Boolean(await redis.set(key, JSON.stringify(session), { XX: true, KEEPTTL: true }));
        return { ok: saved };
    }

    async function list(userId, currentKey, version) {
        const index = indexFor(userId);
        await redis.zRemRangeByScore(index, '-inf', Date.now());
        const ids = [...new Set([sessionId(currentKey), ...await redis.zRange(index, 0, -1)])];
        const stored = await redis.mGet(ids.map(id => prefix + id));
        return stored.flatMap((value, position) => {
            const session = value ? JSON.parse(value) : null;
            if (session?.id !== userId || session.version !== version) return [];
            return [{ id: ids[position], device: session.device || 'Unknown device',
                signed_in_at: session.signedInAt || null, last_active_at: session.lastActiveAt || null,
                current: ids[position] === sessionId(currentKey) }];
        }).sort((a, b) => Number(b.current) - Number(a.current) || (b.last_active_at || '').localeCompare(a.last_active_at || ''));
    }

    async function remove(userId, key, verifyOwner = false) {
        if (verifyOwner) {
            const stored = await redis.get(key);
            if (!stored || JSON.parse(stored).id !== userId) return false;
        }
        const [removed] = await redis.multi().del(key).zRem(indexFor(userId), sessionId(key)).exec();
        return removed > 0;
    }

    return { create, list, remove, touch, idleTimeoutMs };
}

module.exports = { sessionStore, keyFor, prefix, maxSessions };
