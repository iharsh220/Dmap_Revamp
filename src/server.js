const express = require('express');
const helmet = require('helmet');
const { Sequelize } = require('sequelize');
const { createClient } = require('redis');
const fs = require('node:fs/promises');
const path = require('node:path');
const authRoutes = require('./modules/auth/routes');
const emailDelivery = require('./modules/auth/email-delivery');
const requestRoutes = require('./modules/work-requests/routes');
const workspaceRoutes = require('./modules/workspace');

const readEnvironment = require('./config/environment');
const apiErrors = require('./middleware/errors');
const defineModels = require('./models');

async function start() {
    const config = readEnvironment();
    const delivery = emailDelivery();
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
    if (config.trustedProxies.length) app.set('trust proxy', config.trustedProxies);
    app.use(helmet({
        contentSecurityPolicy: {
            directives: { imgSrc: ["'self'", 'data:', 'blob:'], frameSrc: ["'self'", 'blob:'] }
        }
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
    api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
    for (const page of rolePages) {
        api.get('/' + page, (_req, res) => res.redirect(uiPrefix + '/' + page + '/'));
    }
    const auth = authRoutes({ ...models, redis, delivery });
    api.use('/auth', auth.router);
    api.use('/workspace', auth.authenticate, workspaceRoutes(models, db, { uploadDir, legacyUploadDir: config.legacyUploadDir }));
    api.use(auth.authenticate, requestRoutes({ db, models, uploadDir }));
    app.use(apiPrefix, api);
    app.use((_req, res) => res.status(404).json({ success: false, error: 'Route not found.' }));
    app.use(apiErrors);

    app.listen(port, () => console.log('DMap listening on port ' + port));
}

start().catch(error => {
    console.error('DMap could not start.', error.name, error.original?.code || (error.name === 'Error' ? error.message : 'Check the local service configuration.'));
    process.exitCode = 1;
});
