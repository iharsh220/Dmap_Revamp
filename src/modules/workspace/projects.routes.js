// Team project list and project detail (tasks, change requests, submissions with files/links, reviews).
const express = require('express');
const { Op } = require('sequelize');
const { readId } = require('../../middleware/validation');
const { requestFilters } = require('../../middleware/request-filters');
const { listRequests } = require('../work-requests/repository');
const { parseJson } = require('./helpers');

function projectRoutes(models, access, delegation) {
    const router = express.Router();
    const { User, Division, Task, TaskCategory, ChangeRequest, Submission, Attachment,
        RequestType, ProjectType, RequestManager } = models;
    const { divisionsFor, teammateIds, visibleProject } = access;

    router.get('/team-projects', requestFilters, async (req, res) => {
        const ids = await teammateIds(req.user.id);
        res.json({ success: true, ...await listRequests(models, { [Op.in]: ids }, req.requestFilters, true) });
    });

    router.get('/projects/:id', async (req, res) => {
        const id = readId(req.params, 'id', true);
        const { project, own } = await visibleProject(req, id, ['project_name', 'priority', 'brand', 'description', 'remarks',
            'about_project', 'requested_at', 'requested_delivery_date', 'request_type_id', 'project_id']);
        const standIn = !own && await delegation?.activeFor(req.user, project.user_id);
        const [requester, requestType, projectType, briefFiles, managerLinks, requesterDivisions, taskRows] = await Promise.all([
            User.findByPk(project.user_id, { attributes: ['name', 'email'], raw: true }),
            RequestType.findByPk(project.request_type_id, { attributes: ['request_type'], raw: true }),
            project.project_id ? ProjectType.findByPk(project.project_id, { attributes: ['project_type'], raw: true }) : null,
            own ? Attachment.findAll({ attributes: ['id', 'file_name', 'size_bytes', 'mime_type'], where: { work_request_id: id, context: 'request_brief', kind: 'file' }, raw: true }) : [],
            RequestManager.findAll({ attributes: ['manager_id', 'ended_at'], where: { work_request_id: id }, raw: true }),
            divisionsFor(project.user_id).then(ids => Division.findAll({ attributes: ['name'], where: { id: { [Op.in]: ids } }, raw: true })),
            project.status === 'pending' ? [] : Task.findAll({
                attributes: ['id', 'name', 'description', 'status', 'deadline', 'review_stage', 'current_version', 'updated_at'],
                include: [{ model: TaskCategory, as: 'category', attributes: ['name'] }],
                where: { project_id: id, archived: 0 }, order: [['id', 'ASC']], raw: true
            })
        ]);
        const currentManagerIds = managerLinks.filter(row => !row.ended_at).map(row => row.manager_id);
        const taskIds = taskRows.map(task => task.id);
        const [managers, changeRows, submissionRows, outputFiles] = await Promise.all([
            currentManagerIds.length ? User.findAll({ attributes: ['name'], where: { id: { [Op.in]: currentManagerIds } }, raw: true }) : [],
            taskIds.length ? ChangeRequest.findAll({
                attributes: ['id', 'task_id', 'parent_change_id', 'version', 'description', 'status', 'review_stage', 'deadline', 'created_at', 'updated_at'],
                include: [{ model: User, as: 'requester', attributes: ['name'] }],
                where: { work_request_id: id, archived: 0 }, order: [['id', 'DESC']], raw: true
            }) : [],
            taskIds.length ? Submission.findAll({
                attributes: ['id', 'task_id', 'change_request_id', 'version', 'attempt', 'submitted_at', 'outcome', 'notes'],
                where: { work_request_id: id }, order: [['submitted_at', 'ASC'], ['id', 'ASC']], raw: true
            }) : [],
            taskIds.length ? Attachment.findAll({
                attributes: ['id', 'submission_id', 'change_request_id', 'context', 'kind', 'file_name', 'size_bytes', 'mime_type', 'url'],
                where: { work_request_id: id, context: { [Op.in]: ['submission', 'change_brief'] } }, raw: true
            }) : []
        ]);

        // Latest submission of each work item (task alone, or task + change request).
        const latest = new Map();
        for (const submission of submissionRows) latest.set(submission.task_id + ':' + (submission.change_request_id || 0), submission);
        const filesBySubmission = Map.groupBy(outputFiles.filter(file => file.context === 'submission'), file => file.submission_id);
        const briefByChange = Map.groupBy(outputFiles.filter(file => file.context === 'change_brief'), file => file.change_request_id);
        const output = (taskId, changeId) => {
            const submission = latest.get(taskId + ':' + (changeId || 0));
            const items = submission ? filesBySubmission.get(submission.id) || [] : [];
            const links = items.filter(item => item.kind === 'link' && /^https?:\/\//i.test(item.url || '')).map(item => item.url);
            return {
                submission_id: submission?.id ?? null, version: submission?.version ?? null, shared_at: submission?.submitted_at ?? null,
                link: links[0] ?? null, links,
                files: items.filter(item => item.kind === 'file').map(item => ({ id: item.id, name: item.file_name, size: item.size_bytes, mime_type: item.mime_type })),
                notes: submission?.notes ?? null
            };
        };
        const taskById = new Map(taskRows.map(task => [task.id, task]));
        const tasks = taskRows.map(task => ({
            id: task.id, name: task.name, description: task.description, status: task.status, deadline: task.deadline,
            review_stage: task.review_stage, updated_at: task.updated_at, category: task['category.name'] || null,
            ...output(task.id, null)
        }));
        const changes = changeRows.map(change => ({
            id: change.id, task_id: change.task_id, task_name: taskById.get(change.task_id)?.name || null,
            category: taskById.get(change.task_id)?.['category.name'] || null, parent_change_id: change.parent_change_id,
            version: change.version, description: change.description, status: change.status, review_stage: change.review_stage,
            deadline: change.deadline, created_at: change.created_at, requester: change['requester.name'] || null,
            reference_files: (briefByChange.get(change.id) || []).filter(f => f.kind === 'file').map(f => ({ id: f.id, name: f.file_name, size: f.size_bytes, mime_type: f.mime_type })),
            ...output(change.task_id, change.id)
        }));
        res.json({ success: true, data: {
            id: project.id, project_name: project.project_name, status: project.status, priority: project.priority,
            brand: project.brand, description: project.description, remarks: project.remarks, requested_at: project.requested_at,
            requested_delivery_date: project.requested_delivery_date, brief: parseJson(project.about_project), own, can_review: own || Boolean(standIn),
            requester: { name: requester?.name?.trim() || null, email: requester?.email?.trim() || null, divisions: requesterDivisions.map(row => row.name) },
            request_type: requestType?.request_type || null, project_type: projectType?.project_type || null,
            managers: managers.map(row => row.name?.trim()).filter(Boolean),
            files: briefFiles.map(file => ({ id: file.id, name: file.file_name, size: file.size_bytes, mime_type: file.mime_type })),
            tasks, changes
        } });
    });

    // Full timeline of a project from the append-only activity log.
    router.get('/projects/:id/timeline', async (req, res) => {
        const id = readId(req.params, 'id', true);
        await visibleProject(req, id, []);
        const before = readId(req.query, 'before');
        const rows = await models.ActivityLog.findAll({
            attributes: ['id', 'entity', 'action', 'task_id', 'change_request_id', 'actor_name', 'actor_role',
                'from_status', 'to_status', 'from_review_stage', 'to_review_stage', 'comment', 'created_at'],
            where: { work_request_id: id, ...(before ? { id: { [Op.lt]: before } } : {}) },
            order: [['id', 'DESC']], limit: 50, raw: true
        });
        res.json({ success: true, data: rows, next_before: rows.length === 50 ? rows.at(-1).id : null });
    });

    return router;
}

module.exports = projectRoutes;
