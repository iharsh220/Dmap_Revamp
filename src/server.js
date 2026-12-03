const express = require('express');
const helmet = require('helmet');
const { Sequelize } = require('sequelize');
const { createClient } = require('redis');
const fs = require('node:fs/promises');
const path = require('node:path');
const authRoutes = require('./modules/auth/routes');
const { emailQueue } = require('./modules/auth/email-queue');
const emailDelivery = require('./modules/auth/email-delivery');
const requestRoutes = require('./modules/work-requests/routes');
const workspaceRoutes = require('./modules/workspace');

const readEnvironment = require('./config/environment');
const apiErrors = require('./middleware/errors');
const { apiGlobalLimit, writeLimit } = require('./middleware/rate-limits');
const defineModels = require('./models');

async function start() {
    const config = readEnvironment();
    const mailer = emailDelivery();
    const { database, uiPrefix, apiPrefix, port } = config;
    const uploadDir = path.resolve(config.uploadDir);
    const db = new Sequelize(database.name, database.user, database.password, {
        dialect: 'mysql', host: database.host, port: database.port, logging: false
    });
    let redisConnectedOnce = false;
    const redis = createClient({
        ...config.redis,
        disableOfflineQueue: true,
        socket: {
            ...config.redis.socket,
            connectTimeout: 5000,
            reconnectStrategy: attempt => redisConnectedOnce
                ? Math.min(250 * 2 ** Math.min(attempt, 5), 5000)
                : false
        }
    });
    redis.on('ready', () => { redisConnectedOnce = true; });
    redis.on('error', error => console.error('Redis connection error', error.code || error.constructor.name));

    const models = defineModels(db);
    try {
        await db.authenticate();
        await models.LoginAudit.findOne({ attributes: ['id'] }).catch(error => {
            if (error.original?.code === 'ER_NO_SUCH_TABLE') {
                throw new Error('The database does not have the DMap 3 schema. Import database/import/dmap_full_import.sql into an empty database.');
            }
            throw error;
        });
        await redis.connect();
        await fs.mkdir(uploadDir, { recursive: true, mode: 0o700 });
    } catch (error) {
        if (redis.isOpen) redis.destroy();
        await db.close();
        throw error;
    }

    const app = express();
    app.disable('x-powered-by');
    if (config.trustedProxies.length) app.set('trust proxy', config.trustedProxies);
    app.use(helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'data:', 'blob:'],
                frameSrc: ["'self'", 'blob:'],
                connectSrc: ["'self'"],
                objectSrc: ["'none'"],
                baseUri: ["'self'"],
                formAction: ["'self'"],
                frameAncestors: ["'none'"]
            }
        },
        referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
        crossOriginOpenerPolicy: { policy: 'same-origin' }
    }));
    app.use(express.json({ limit: '16kb' }));
    const rolePages = ['login', 'pmt', 'manager', 'user'];
    const loginPage = (_req, res) => res.redirect(uiPrefix + '/login/');
    app.get('/', loginPage);
    const ui = express.Router();
    ui.get('/', loginPage);
    const client = express.static(path.join(__dirname, '../public/pmt'));
    ui.use([...rolePages, 'register', 'forgot-password'].map(page => '/' + page), client);
    app.use(uiPrefix || '/', ui);

    const api = express.Router();
    api.use((_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        res.set('Pragma', 'no-cache');
        next();
    });
    api.use(apiGlobalLimit);
    for (const page of rolePages) {
        api.get('/' + page, (_req, res) => res.redirect(uiPrefix + '/' + page + '/'));
    }
    const delivery = mailer && emailQueue(redis, mailer, models.AccountEvent);
    const auth = authRoutes({ ...models, redis, delivery, sessionIdleMinutes: config.sessionIdleMinutes });
    api.use('/auth', auth.router);
    api.use('/workspace', auth.authenticate, writeLimit, workspaceRoutes(models, db, { uploadDir, legacyUploadDir: config.legacyUploadDir }));
    api.use(auth.authenticate, writeLimit, requestRoutes({ db, models, uploadDir }));
    app.use(apiPrefix, api);
    app.use((_req, res) => res.status(404).json({ success: false, error: 'Route not found.' }));
    app.use(apiErrors);

    const server = app.listen(port, () => console.log('DMap listening on port ' + port));
    async function shutdown() {
        await new Promise(resolve => server.close(resolve));
        try {
            await delivery?.close();
        } finally {
            if (redis.isOpen) redis.destroy();
            await db.close();
        }
    }
    const stop = () => shutdown().catch(error => {
        console.error('DMap shutdown error', error.code || error.name);
        process.exitCode = 1;
    });
    process.once('SIGTERM', stop);
    process.once('SIGINT', stop);
}

start().catch(error => {
    console.error('DMap could not start.', error.name, error.original?.code || (error.name === 'Error' ? error.message : 'Check the local service configuration.'));
    process.exitCode = 1;
});
