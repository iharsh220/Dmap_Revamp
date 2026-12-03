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

function reviewRoutes(models, access, db, delegation) {
    const router = express.Router();
    const { WorkRequest, Task, ChangeRequest, Submission, Review, ActivityLog } = models;
    const { visibleProject } = access;

    async function withProjectReview(req, res, action) {
        const id = readId(req.params, 'id', true);
        await visibleProject(req, id, []);

        const result = await db.transaction(async transaction => {
            const lock = transaction.LOCK.UPDATE;
            // Single-item reviews and bulk reviews serialize on the same project row.
            const project = await WorkRequest.findOne({
                where: { id, is_deleted: 0 }, raw: true, transaction, lock
            });
            if (!project) throw httpError(404, 'Project not found.');
            const own = project.user_id === req.user.id;
            const standIn = own ? null : await delegation?.activeFor(req.user, project.user_id, transaction);
            if (!own && !standIn) throw httpError(403, 'Only the requester or their active stand-in can review this output.');
            if (['cancelled', 'rejected'].includes(project.status)) throw httpError(409, 'This project is closed.');
            const tasks = await Task.findAll({
                where: { project_id: id, archived: 0, status: LIVE }, order: [['id', 'ASC']], raw: true, transaction, lock
            });
            const changes = await ChangeRequest.findAll({
                where: { work_request_id: id, archived: 0, status: LIVE }, order: [['id', 'ASC']], raw: true, transaction, lock
            });
            const taskIds = new Set(tasks.map(task => task.id));
            const items = [
                ...tasks.map(task => ({ ...task, kind: 'task', task_id: task.id })),
                ...changes.map(change => ({ ...change, kind: 'change' }))
            ];
            const logActivity = activityLogger(ActivityLog, id, req.user, transaction);
            const log = standIn ? (action, entry = {}) => logActivity(action, {
                ...entry, relatedUserId: project.user_id,
                details: { ...entry.details, delegation_id: standIn.id, on_behalf_of_user_id: project.user_id }
            }) : logActivity;
            const now = new Date();

            async function markCompleted(item, details) {
                const Model = item.kind === 'task' ? Task : ChangeRequest;
                await Model.update({ status: 'completed', review_stage: 'final_approved',
                    completed_at: item.completed_at || now, updated_at: now }, { where: { id: item.id }, transaction });
                if (details) {
                    await log('completed_from_revision', {
                        entity: item.kind === 'task' ? 'task' : 'change_request',
                        taskId: item.task_id, changeRequestId: item.kind === 'change' ? item.id : null,
                        fromStatus: item.status, toStatus: 'completed',
                        fromReviewStage: item.review_stage, toReviewStage: 'final_approved', details
                    });
                }
                item.status = 'completed';
                item.review_stage = 'final_approved';
            }

            async function reviewItem(item, decision, reason, bulk = false) {
                const { kind, task_id: taskId } = item;
                const changeId = kind === 'change' ? item.id : null;
                const approved = decision === 'approve';
                const fromStatus = item.status;
                const fromReviewStage = item.review_stage;
                const nextStage = approved ? 'final_approved' : 'change_requested';
                const submission = await Submission.findOne({
                    attributes: ['id'], where: { task_id: taskId, change_request_id: changeId },
                    order: [['submitted_at', 'DESC'], ['id', 'DESC']], raw: true, transaction
                });
                if (approved) {
                    await markCompleted(item);
                } else {
                    const Model = kind === 'task' ? Task : ChangeRequest;
                    await Model.update({ review_stage: nextStage, updated_at: now }, { where: { id: item.id }, transaction });
                }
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
                    fromStatus, toStatus: item.status, fromReviewStage, toReviewStage: nextStage, comment: reason,
                    details: change ? { new_change_request_id: change.id, version: change.version } : bulk ? { bulk: true } : null
                });
                if (change) {
                    await log('change_request_created', {
                        entity: 'change_request', taskId, changeRequestId: change.id, toStatus: 'm_pending', comment: reason,
                        details: { version: change.version, parent_id: changeId }
                    });
                }
                return { review_stage: nextStage, change_request_id: change?.id ?? null, version: change?.version ?? null };
            }

            async function completeProject() {
                // A revision can resolve the earlier output that PMT sent back. Keep its original review intact.
                const byParent = Map.groupBy(items.filter(item => item.kind === 'change'),
                    item => item.parent_change_id == null ? 'task:' + item.task_id : 'change:' + item.parent_change_id);
                let resolved;
                do {
                    resolved = false;
                    for (const item of items) {
                        if (item.review_stage !== 'change_requested' || !taskIds.has(item.task_id)) continue;
                        const revisions = byParent.get(item.kind + ':' + item.id);
                        if (revisions?.length && revisions.every(revision => revision.review_stage === 'final_approved')) {
                            await markCompleted(item, { approved_revision_ids: revisions.map(revision => revision.id) });
                            resolved = true;
                        }
                    }
                } while (resolved);

                if (!tasks.length || items.some(item => item.review_stage !== 'final_approved')) return false;
                for (const item of items) {
                    if (item.status === 'completed') continue;
                    const fromStatus = item.status;
                    await markCompleted(item);
                    await log('completed_after_approval', {
                        entity: item.kind === 'task' ? 'task' : 'change_request', taskId: item.task_id,
                        changeRequestId: item.kind === 'change' ? item.id : null, fromStatus, toStatus: 'completed'
                    });
                }
                if (project.status === 'completed') return true;
                await WorkRequest.update({ status: 'completed', completed_at: now, updated_at: now }, { where: { id }, transaction });
                await log('auto_completed', { fromStatus: project.status, toStatus: 'completed', comment: 'All work approved by the requester.' });
                return true;
            }

            return action({ items, taskIds, reviewItem, completeProject, log });
        });
        res.json({ success: true, data: result });
    }

    router.post('/projects/:id/review', async (req, res) => {
        const body = req.body ?? {};
        const kind = readText(body, 'kind', 10, true);
        const itemId = readId(body, 'item_id', true);
        const decision = readText(body, 'decision', 10, true);
        if (!['task', 'change'].includes(kind) || !['approve', 'change'].includes(decision)) throw badRequest('Select a valid review action.');
        const reason = readText(body, 'reason', 4000, decision === 'change');
        if (decision === 'change' && reason.split(/\s+/).length < 3) throw badRequest('Describe the change you need in a few words.');

        await withProjectReview(req, res, async ({ items, taskIds, reviewItem, completeProject }) => {
            const item = items.find(candidate => candidate.kind === kind && candidate.id === itemId);
            if (!item || !taskIds.has(item.task_id)) throw httpError(404, 'This output is no longer available.');
            if (item.review_stage !== 'pm_review') throw httpError(409, 'This output was already reviewed. Refresh to see its current state.');
            const review = await reviewItem(item, decision, reason);
            return { ...review, project_completed: decision === 'approve' && await completeProject() };
        });
    });

    router.post('/projects/:id/review/approve-all', async (req, res) => {
        await withProjectReview(req, res, async ({ items, taskIds, reviewItem, completeProject, log }) => {
            const pending = items.filter(item => taskIds.has(item.task_id) && item.review_stage === 'pm_review');
            if (!pending.length) throw httpError(409, 'No output is awaiting your approval.');
            for (const item of pending) await reviewItem(item, 'approve', null, true);
            await log('pmt_approved_all', { details: { approved_count: pending.length } });
            return { approved_count: pending.length, project_completed: await completeProject() };
        });
    });

    return router;
}

module.exports = reviewRoutes;
