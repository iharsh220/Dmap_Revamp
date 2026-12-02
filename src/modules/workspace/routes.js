const express = require('express');
const { Op, col, fn, where } = require('sequelize');
const { readId, readText } = require('../../middleware/validation');
const { requestFilters } = require('../../middleware/request-filters');
const { listRequests } = require('../work-requests/repository');

function workspaceRoutes(models) {
    const router = express.Router();
    const { User, UserDivision, Division, Department, JobRole, Activity, WorkRequest, Task } = models;

    async function divisionsFor(userId) {
        const memberships = await UserDivision.findAll({
            attributes: ['division_id'], where: { user_id: userId }, raw: true
        });
        return memberships.map(row => row.division_id);
    }

    async function teammateIds(userId) {
        const divisions = await divisionsFor(userId);
        const memberships = await UserDivision.findAll({
            attributes: ['user_id'], where: { division_id: { [Op.in]: divisions } }, raw: true
        });
        return [...new Set(memberships.map(row => row.user_id))];
    }

    router.get('/team-projects', requestFilters, async (req, res) => {
        const ids = await teammateIds(req.user.id);
        res.json({ success: true, ...await listRequests(models, { [Op.in]: ids }, req.requestFilters, true) });
    });

    router.get('/projects/:id', async (req, res) => {
        const id = readId(req.params, 'id', true);
        const project = await WorkRequest.findOne({
            attributes: ['id', 'user_id', 'project_name', 'status', 'priority', 'brand', 'description', 'requested_at'],
            where: { id, is_deleted: 0 }, include: [{ model: User, as: 'requester', attributes: ['name'] }], raw: true
        });
        const own = project?.user_id === req.user.id;
        if (!project || (!own && (project.status === 'draft' || !(await teammateIds(req.user.id)).includes(project.user_id)))) {
            return res.status(404).json({ success: false, error: 'Project not found.' });
        }
        const tasks = project.status === 'pending' ? [] : await Task.findAll({
            attributes: ['id', 'status', 'name', 'deadline', 'review_stage'],
            where: { project_id: id, archived: 0 }, order: [['id', 'ASC']], raw: true
        });
        const { user_id: _owner, ...data } = project;
        res.json({ success: true, data: { ...data, tasks } });
    });

    router.get('/activities', async (req, res) => {
        const search = readText(req.query, 'search', 100);
        const active = req.query.tab === 'archive' ? 0 : 1;
        const page = readId(req.query, 'page') || 1;
        const limit = 15;
        const scope = { division_id: { [Op.in]: await divisionsFor(req.user.id) }, active };
        if (search) scope[Op.and] = [where(fn('LOCATE', search, col('name')), { [Op.gt]: 0 })];
        const result = await Activity.findAndCountAll({
            where: scope, order: [['id', 'DESC']], limit, offset: (page - 1) * limit, raw: true
        }).catch(error => {
            if (error.original?.code === 'ER_NO_SUCH_TABLE') {
                return null;
            }
            throw error;
        });
        if (!result) {
            return res.status(409).json({ success: false, error: 'Activity setup is pending. Contact your DMap administrator.' });
        }
        res.json({ success: true, data: result.rows, pagination: { total_pages: Math.ceil(result.count / limit) } });
    });

    router.get('/profile', async (req, res) => {
        const user = await User.findByPk(req.user.id, {
            attributes: ['name', 'email', 'department_id', 'job_role_id'], raw: true
        });
        if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
        const [department, role, divisions] = await Promise.all([
            user.department_id ? Department.findByPk(user.department_id, { attributes: ['department_name'], raw: true }) : null,
            user.job_role_id ? JobRole.findByPk(user.job_role_id, { attributes: ['name'], raw: true }) : null,
            divisionsFor(req.user.id).then(ids => Division.findAll({ where: { id: { [Op.in]: ids } }, raw: true }))
        ]);
        res.json({ success: true, data: {
            name: user.name, email: user.email, department: department?.department_name, role: role?.name,
            divisions: divisions.map(division => division.name)
        } });
    });

    return router;
}

module.exports = workspaceRoutes;
