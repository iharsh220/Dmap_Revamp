const { Op, col, fn, where, literal } = require('sequelize');

// Rank before pagination so older projects awaiting review reach the first page.
const awaitingReview = literal(`(
    EXISTS (
        SELECT 1 FROM tasks t
        WHERE t.work_request_id = WorkRequest.id AND t.is_deleted = 0
          AND t.review_stage = 'pm_review' AND t.shared_with_pmt_at IS NOT NULL
    )
    OR EXISTS (
        SELECT 1 FROM change_requests c
        INNER JOIN tasks t ON t.id = c.task_id AND t.is_deleted = 0
        WHERE c.work_request_id = WorkRequest.id AND c.is_deleted = 0
          AND c.review_stage = 'pm_review' AND c.shared_with_pmt_at IS NOT NULL
    )
)`);

async function listRequests({ WorkRequest, Task, User }, ownerScope, filters, team = false) {
    const { page, limit, sort, status, tab, projectStatuses, priority, search, requestType } = filters;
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
    const reviewFirst = !team && tab === 'inprogress';
    const { rows, count } = await WorkRequest.findAndCountAll({
        where: scope,
        attributes: ['id', 'project_name', 'brand', 'status', 'priority', 'requested_at',
            ...(reviewFirst ? [[awaitingReview, 'needs_pmt_review']] : [])],
        include: team ? [{ model: User, as: 'requester', attributes: ['name'] }] : [],
        order: [...(reviewFirst ? [[col('needs_pmt_review'), 'DESC']] : []), ['id', sort === 'oldest' ? 'ASC' : 'DESC']],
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
    const data = rows.map(row => ({
        ...row,
        ...(reviewFirst ? { needs_pmt_review: Number(row.needs_pmt_review) === 1 } : {}),
        tasks: grouped.get(row.id) || []
    }));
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

module.exports = { listRequests, findManagers, awaitingReview };
