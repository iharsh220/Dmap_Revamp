const { Queue, Worker, UnrecoverableError } = require('bullmq');
const { accountAudit } = require('./account-audit');

const pendingEmailSeconds = 900;
// Reuse the link on retries without extending its lifetime or recreating a consumed token.
const activateLink = `
    local flow
    if #KEYS == 3 then
        local raw = redis.call('GET', KEYS[3])
        if not raw then return 0 end
        flow = cjson.decode(raw)
        if flow.verified then return 0 end
    end
    if redis.call('EXISTS', KEYS[2]) == 1 then
        return redis.call('EXISTS', KEYS[1])
    end
    local ttl = tonumber(ARGV[2])
    redis.call('SET', KEYS[1], ARGV[1], 'EX', ttl)
    redis.call('SET', KEYS[2], '1', 'EX', ttl + tonumber(ARGV[3]))
    if flow then
        local now = redis.call('TIME')
        flow.expiresAt = tonumber(now[1]) * 1000 + math.floor(tonumber(now[2]) / 1000) + ttl * 1000
        redis.call('SET', KEYS[3], cjson.encode(flow), 'EX', ttl)
    end
    return 1
`;

function emailQueue(redis, mailer, AccountEvent) {
    const name = 'account-email';
    const options = { connection: redis, prefix: 'dmap:queue' };
    const queue = new Queue(name, {
        ...options,
        defaultJobOptions: {
            attempts: 3, backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: true, removeOnFail: true
        }
    });
    const record = accountAudit(AccountEvent);
    const reportError = error => console.error('Account email queue error', error.code || error.name);
    const audit = (job, outcome) => {
        const { action, ip, ...details } = job.data.audit;
        return record({ ip, socket: {} }, action, outcome, details).catch(reportError);
    };
    const pendingAudits = new Set();
    const worker = new Worker(name, async job => {
        const { to, subject, instruction, mode, token, profile, link } = job.data;
        if (link) {
            if (Date.now() >= job.timestamp + pendingEmailSeconds * 1000) {
                throw new UnrecoverableError('Account email expired in queue.');
            }
            const keys = [link.key, link.key + ':issued'];
            if (link.payload.key) keys.push(link.payload.key);
            const active = await redis.eval(activateLink, {
                keys, arguments: [JSON.stringify(link.payload), String(link.ttl), String(pendingEmailSeconds)]
            });
            if (!active) throw new UnrecoverableError('Account email link is no longer active.');
        }
        try {
            await mailer.send(to, subject, instruction, mode, token, profile);
        } catch (error) {
            const failure = Number(error.responseCode) >= 500
                ? new UnrecoverableError('SMTP rejected account email.')
                : new Error('SMTP account email attempt failed.');
            throw failure;
        }
        await audit(job, 'success');
    }, { ...options, concurrency: 2 });

    queue.on('error', reportError);
    worker.on('error', reportError);
    worker.on('failed', (job, error) => {
        if (job && (error.name === 'UnrecoverableError' || job.attemptsMade >= job.opts.attempts ||
            error.message === 'job stalled more than allowable limit')) {
            const write = audit(job, 'failed');
            pendingAudits.add(write);
            void write.then(() => pendingAudits.delete(write));
        }
    });

    return {
        async enqueue(data) {
            if (!redis.isReady) throw new Error('Account email queue is unavailable.');
            await queue.add(data.mode, data, { jobId: data.mode + '-' + data.audit.flowId });
        },
        async close() {
            await worker.close();
            await Promise.all(pendingAudits);
            await queue.close();
            mailer.close?.();
        }
    };
}

module.exports = { emailQueue, pendingEmailSeconds };
