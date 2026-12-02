const { Op, col, fn, where } = require('sequelize');

async function listRequests({ WorkRequest, Task, User }, ownerScope, filters, team = false) {
    const { page, limit, sort, status, projectStatuses, priority, search, requestType } = filters;
    const scope = { user_id: ownerScope, is_deleted: 0 };
    if (projectStatuses && status && !projectStatuses.includes(status)) {
        return { data: [], pagination: { page, limit, total: 0, total_pages: 0 } };
    }
    if (status) scope.status = status;
    else if (projectStatuses) scope.status = { [Op.in]: projectStatuses };
    if (team) scope[Op.and] = [{ status: { [Op.ne]: 'draft' } }];
    if (priority) scope.priority = priority;
    if (requestType) scope.request_type_id = requestType;
    if (search) {
        scope[Op.or] = ['title', 'brand'].map(column =>
            where(fn('LEFT', col('WorkRequest.' + column), fn('CHAR_LENGTH', search)), search));
    }
    const { rows, count } = await WorkRequest.findAndCountAll({
        where: scope,
        attributes: ['id', 'project_name', 'brand', 'status', 'priority', 'requested_at'],
        include: team ? [{ model: User, as: 'requester', attributes: ['name'] }] : [],
        order: [['id', sort === 'oldest' ? 'ASC' : 'DESC']],
        limit,
        offset: (page - 1) * limit,
        raw: true
    });
    const taskProjects = rows.filter(row => row.status !== 'pending').map(row => row.id);
    const tasks = taskProjects.length ? await Task.findAll({
        where: { project_id: { [Op.in]: taskProjects }, archived: 0 },
        attributes: ['id', 'project_id', 'name', 'status', 'deadline', 'review_stage', 'shared_with_pmt_at'],
        order: [['project_id', 'ASC'], ['id', 'ASC']], raw: true
    }) : [];
    const grouped = Map.groupBy(tasks, task => task.project_id);
    const data = rows.map(row => ({ ...row, tasks: grouped.get(row.id) || [] }));
    return { data, pagination: { page, limit, total: count, total_pages: Math.ceil(count / limit) } };
}

/** Current, active managers of every division the request type routes to. */
async function findManagers({ RequestDivision, User, UserDivision, JobRole }, requestType, transaction) {
    const divisions = await RequestDivision.findAll({
        attributes: ['division_id'], where: { request_id: requestType }, raw: true, transaction
    });
    if (!divisions.length) return [];
    return User.findAll({
        attributes: ['id', 'name'],
        where: { account_status: 'active' },
        include: [
            { model: JobRole, as: 'jobRole', attributes: [], required: true, where: { workflow_role: 'manager' } },
            { model: UserDivision, as: 'memberships', attributes: [], required: true,
                where: { division_id: divisions.map(row => row.division_id), left_at: null } }
        ],
        transaction
    });
}

module.exports = { listRequests, findManagers };
