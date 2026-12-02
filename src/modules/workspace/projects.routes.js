// Team project list and project detail (tasks, change requests, output, files).
const express = require('express');
const { Op } = require('sequelize');
const { readId } = require('../../middleware/validation');
const { requestFilters } = require('../../middleware/request-filters');
const { listRequests } = require('../work-requests/repository');
const { parseJson } = require('./helpers');

function projectRoutes(models, access) {
    const router = express.Router();
    const { User, Division, Task, TaskCategory, LegacyTaskDetail, ChangeRequest, LegacyChangeDetail,
        RequestType, ProjectType, RequestDocument, RequestManager } = models;
    const { divisionsFor, teammateIds, visibleProject } = access;

    router.get('/team-projects', requestFilters, async (req, res) => {
        const ids = await teammateIds(req.user.id);
        res.json({ success: true, ...await listRequests(models, { [Op.in]: ids }, req.requestFilters, true) });
    });

    router.get('/projects/:id', async (req, res) => {
        const id = readId(req.params, 'id', true);
        const { project, own } = await visibleProject(req, id, ['project_name', 'priority', 'brand', 'description', 'remarks',
            'about_project', 'requested_at', 'request_type_id', 'project_id']);
        const [requester, requestType, projectType, files, managerLinks, requesterDivisions] = await Promise.all([
            User.findByPk(project.user_id, { attributes: ['name', 'email'], raw: true }),
            RequestType.findByPk(project.request_type_id, { attributes: ['request_type'], raw: true }),
            project.project_id ? ProjectType.findByPk(project.project_id, { attributes: ['project_type'], raw: true }) : null,
            own ? RequestDocument.findAll({ attributes: ['id', 'document_name', 'document_size'], where: { work_request_id: id }, raw: true }) : [],
            RequestManager.findAll({ attributes: ['manager_id'], where: { work_request_id: id }, raw: true }),
            divisionsFor(project.user_id).then(ids => Division.findAll({ attributes: ['name'], where: { id: { [Op.in]: ids } }, raw: true }))
        ]);
        const managers = managerLinks.length ? await User.findAll({
            attributes: ['name'], where: { id: { [Op.in]: managerLinks.map(row => row.manager_id) } }, raw: true
        }) : [];
        const taskRows = project.status === 'pending' ? [] : await Task.findAll({
            attributes: ['id', 'name', 'description', 'status', 'deadline', 'review_stage', 'updated_at'],
            include: [{ model: TaskCategory, as: 'category', attributes: ['name'] }],
            where: { project_id: id, archived: 0 }, order: [['id', 'ASC']], raw: true
        });
        const taskIds = taskRows.map(task => task.id);
        const [taskDetails, changeRows] = taskIds.length ? await Promise.all([
            LegacyTaskDetail.findAll({ where: { task_id: { [Op.in]: taskIds } }, raw: true }),
            ChangeRequest.findAll({
                attributes: ['id', 'task_id', 'parent_change_id', 'description', 'status', 'review_stage', 'deadline', 'created_at', 'updated_at'],
                include: [{ model: User, as: 'requester', attributes: ['name'] }],
                where: { task_id: { [Op.in]: taskIds }, archived: 0 }, order: [['id', 'DESC']], raw: true
            })
        ]) : [[], []];
        const changeDetails = changeRows.length ? await LegacyChangeDetail.findAll({
            where: { change_request_id: { [Op.in]: changeRows.map(row => row.id) } }, raw: true
        }) : [];
        const taskExtra = new Map(taskDetails.map(row => [row.task_id, parseJson(row.details) || {}]));
        const changeExtra = new Map(changeDetails.map(row => [row.change_request_id, parseJson(row.details) || {}]));
        const taskNames = new Map(taskRows.map(task => [task.id, task]));
        const output = extra => ({
            link: typeof extra.link === 'string' && /^https?:\/\//i.test(extra.link) ? extra.link : null,
            version: typeof extra.version === 'string' ? extra.version : null,
            shared_at: extra.shared_with_client_at || null
        });
        const tasks = taskRows.map(task => ({
            id: task.id, name: task.name, description: task.description, status: task.status, deadline: task.deadline,
            review_stage: task.review_stage, updated_at: task.updated_at, category: task['category.name'] || null,
            ...output(taskExtra.get(task.id) || {})
        }));
        const changes = changeRows.map(change => ({
            id: change.id, task_id: change.task_id, task_name: taskNames.get(change.task_id)?.name || null,
            category: taskNames.get(change.task_id)?.['category.name'] || null, parent_change_id: change.parent_change_id,
            description: change.description, status: change.status, review_stage: change.review_stage,
            deadline: change.deadline, created_at: change.created_at, requester: change['requester.name'] || null,
            ...output(changeExtra.get(change.id) || {})
        }));
        res.json({ success: true, data: {
            id: project.id, project_name: project.project_name, status: project.status, priority: project.priority,
            brand: project.brand, description: project.description, remarks: project.remarks, requested_at: project.requested_at,
            brief: parseJson(project.about_project), own,
            requester: { name: requester?.name?.trim() || null, email: own ? requester?.email : null, divisions: requesterDivisions.map(row => row.name) },
            request_type: requestType?.request_type || null, project_type: projectType?.project_type || null,
            managers: managers.map(row => row.name?.trim()).filter(Boolean),
            files: files.map(file => ({ id: file.id, name: file.document_name, size: file.document_size })),
            tasks, changes
        } });
    });

    return router;
}

module.exports = projectRoutes;
