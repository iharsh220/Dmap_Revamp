// PMT review of manager-shared output: approve (work finished) or request changes (new change request V2, V3 ...).
// Everything happens in one transaction: item stage, review record, submission outcome, new change request,
// project auto-completion and the activity log rows.
const express = require('express');
const { Op } = require('sequelize');
const { badRequest, readId, readText } = require('../../middleware/validation');
const activityLogger = require('../work-requests/history');

const LIVE = { [Op.notIn]: ['cancelled', 'rejected'] };

function httpError(status, message) {
    return Object.assign(new Error(message), { status });
}

function nextVersion(versions) {
    const numbers = versions.map(version => Number(String(version).replace(/\D/g, '')) || 1);
    return 'V' + (Math.max(1, ...numbers) + 1);
}

function reviewRoutes(models, access, db) {
    const router = express.Router();
    const { WorkRequest, Task, ChangeRequest, Submission, Review, ActivityLog } = models;
    const { visibleProject } = access;

    // Only the requester may review.
    router.post('/projects/:id/review', async (req, res) => {
        const id = readId(req.params, 'id', true);
        const body = req.body ?? {};
        const kind = readText(body, 'kind', 10, true);
        const itemId = readId(body, 'item_id', true);
        const decision = readText(body, 'decision', 10, true);
        if (!['task', 'change'].includes(kind) || !['approve', 'change'].includes(decision)) throw badRequest('Select a valid review action.');
        const reason = readText(body, 'reason', 4000, decision === 'change');
        if (decision === 'change' && reason.split(/\s+/).length < 3) throw badRequest('Describe the change you need in a few words.');
        const { project, own } = await visibleProject(req, id, ['project_name']);
        if (!own) return res.status(403).json({ success: false, error: 'Only the requester can review this output.' });

        const result = await db.transaction(async transaction => {
            const lock = transaction.LOCK.UPDATE;
            const Model = kind === 'task' ? Task : ChangeRequest;
            const item = await Model.findOne({ where: { id: itemId, archived: 0 }, raw: true, transaction, lock });
            const taskId = kind === 'task' ? item?.id : item?.task_id;
            const task = taskId && await Task.findOne({ attributes: ['id', 'project_id', 'name'], where: { id: taskId }, raw: true, transaction });
            if (!item || task?.project_id !== id) throw httpError(404, 'This output is no longer available.');
            if (item.review_stage !== 'pm_review') throw httpError(409, 'This output was already reviewed. Refresh to see its current state.');

            const now = new Date();
            const changeId = kind === 'change' ? item.id : null;
            const approved = decision === 'approve';
            const nextStage = approved ? 'final_approved' : 'change_requested';
            const log = activityLogger(ActivityLog, id, req.user, transaction, { actorRole: 'pmt' });
            const submission = await Submission.findOne({
                attributes: ['id'], where: { task_id: taskId, change_request_id: changeId },
                order: [['submitted_at', 'DESC'], ['id', 'DESC']], raw: true, transaction
            });

            await Model.update({ review_stage: nextStage, updated_at: now, ...(approved ? { completed_at: now } : {}) },
                { where: { id: item.id }, transaction });
            if (submission) {
                await Submission.update({ outcome: approved ? 'approved' : 'changes_requested' }, { where: { id: submission.id }, transaction });
            }

            let change = null;
            if (!approved) {
                const siblings = await ChangeRequest.findAll({ attributes: ['version'], where: { task_id: taskId }, raw: true, transaction, lock });
                change = await ChangeRequest.create({
                    work_request_id: id, task_id: taskId, parent_change_id: changeId, requester_id: req.user.id, raised_by_role: 'pmt',
                    version: nextVersion(siblings.map(row => row.version)), description: reason,
                    status: 'm_pending', review_stage: 'not_started', archived: 0, created_at: now, updated_at: now
                }, { transaction });
            }
            await Review.create({
                work_request_id: id, task_id: taskId, change_request_id: changeId, submission_id: submission?.id ?? null,
                stage: 'pmt', reviewer_id: req.user.id, decision: approved ? 'approved' : 'changes_requested',
                comment: reason, created_change_request_id: change?.id ?? null, reviewed_at: now
            }, { transaction });
            await log(approved ? 'pmt_approved' : 'pmt_changes_requested', {
                entity: kind === 'task' ? 'task' : 'change_request', taskId, changeRequestId: changeId, submissionId: submission?.id ?? null,
                fromReviewStage: item.review_stage, toReviewStage: nextStage, comment: reason,
                details: change ? { new_change_request_id: change.id, version: change.version } : null
            });
            if (change) {
                await log('change_request_created', {
                    entity: 'change_request', taskId, changeRequestId: change.id, toStatus: 'm_pending', comment: reason,
                    details: { version: change.version, parent_id: changeId }
                });
            }

            // Auto-complete the request once every live task and change is finally approved.
            let projectCompleted = false;
            if (approved) {
                const [openTasks, openChanges] = await Promise.all([
                    Task.count({ where: { project_id: id, archived: 0, status: LIVE, review_stage: { [Op.ne]: 'final_approved' } }, transaction }),
                    ChangeRequest.count({ where: { work_request_id: id, archived: 0, status: LIVE, review_stage: { [Op.ne]: 'final_approved' } }, transaction })
                ]);
                if (!openTasks && !openChanges) {
                    const [updated] = await WorkRequest.update({ status: 'completed', completed_at: now, updated_at: now },
                        { where: { id, status: { [Op.ne]: 'completed' } }, transaction });
                    if (updated) {
                        projectCompleted = true;
                        await log('auto_completed', { fromStatus: project.status, toStatus: 'completed', comment: 'All work approved by the requester.' });
                    }
                }
            }
            return { review_stage: nextStage, change_request_id: change?.id ?? null, version: change?.version ?? null, project_completed: projectCompleted };
        });
        console.info(JSON.stringify({ event: 'pmt_review', decision, kind, projectId: project.id, actorId: req.user.id }));
        res.json({ success: true, data: result });
    });

    return router;
}

module.exports = reviewRoutes;
