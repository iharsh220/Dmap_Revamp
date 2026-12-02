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
        scope[Op.or] = ['name', 'brand'].map(name =>
            where(fn('LEFT', col('WorkRequest.' + name), fn('CHAR_LENGTH', search)), search));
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
        attributes: ['id', 'project_id', 'name', 'status', 'deadline', 'review_stage'],
        order: [['project_id', 'ASC'], ['id', 'ASC']], raw: true
    }) : [];
    const grouped = Map.groupBy(tasks, task => task.project_id);
    const data = rows.map(row => ({ ...row, tasks: grouped.get(row.id) || [] }));
    return { data, pagination: { page, limit, total: count, total_pages: Math.ceil(count / limit) } };
}

async function findManagers({ RequestDivision, User, UserDivision }, requestType, transaction) {
    const divisions = await RequestDivision.findAll({
        attributes: ['division_id'], where: { request_id: requestType }, raw: true, transaction
    });
    return User.findAll({
        attributes: ['id', 'name'],
        where: { job_role_id: [2, 3], account_status: 'active' },
        include: [{
            model: UserDivision, as: 'memberships', attributes: [], required: true,
            where: { division_id: divisions.map(row => row.division_id) }
        }],
        transaction
    });
}

module.exports = { listRequests, findManagers };
