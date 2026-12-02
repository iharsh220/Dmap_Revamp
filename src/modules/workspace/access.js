// Division-based visibility shared by the workspace routes.
const { Op } = require('sequelize');

function workspaceAccess({ UserDivision, WorkRequest }) {
    async function divisionsFor(userId) {
        const memberships = await UserDivision.findAll({
            attributes: ['division_id'], where: { user_id: userId, left_at: null }, raw: true
        });
        return memberships.map(row => row.division_id);
    }

    async function teammateIds(userId) {
        const divisions = await divisionsFor(userId);
        const memberships = await UserDivision.findAll({
            attributes: ['user_id'], where: { division_id: { [Op.in]: divisions }, left_at: null }, raw: true
        });
        return [...new Set(memberships.map(row => row.user_id))];
    }

    /** A project is visible to its requester and, unless draft, to people sharing a division with them. */
    async function visibleProject(req, id, attributes) {
        const project = await WorkRequest.findOne({ attributes: ['id', 'user_id', 'status', ...attributes], where: { id, is_deleted: 0 }, raw: true });
        const own = project?.user_id === req.user.id;
        if (!project || (!own && (project.status === 'draft' || !(await teammateIds(req.user.id)).includes(project.user_id)))) {
            throw Object.assign(new Error('Project not found.'), { status: 404 });
        }
        return { project, own };
    }

    return { divisionsFor, teammateIds, visibleProject };
}

module.exports = workspaceAccess;
