// Workspace API mounted at /workspace (requires a signed-in session).
const express = require('express');
const workspaceAccess = require('./access');
const projectRoutes = require('./projects.routes');
const reviewRoutes = require('./review.routes');
const activityRoutes = require('./activities.routes');
const profileRoutes = require('./profile.routes');
const attachmentRoutes = require('./attachment.routes');

function workspaceRoutes(models, db, storage) {
    const router = express.Router();
    const access = workspaceAccess(models);
    router.use(projectRoutes(models, access));
    router.use(attachmentRoutes(models, access, storage));
    router.use(reviewRoutes(models, access, db));
    router.use(activityRoutes(models, access));
    router.use(profileRoutes(models, access));
    return router;
}

module.exports = workspaceRoutes;
