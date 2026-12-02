// PMT review of manager-shared output: approve, or request a change (creates a change request).
const express = require('express');
const { badRequest, readId, readText } = require('../../middleware/validation');
const requestHistory = require('../work-requests/history');

function reviewRoutes(models, access, db) {
    const router = express.Router();
    const { Task, ChangeRequest, TaskReviewEvent, RequestHistory } = models;
    const { visibleProject } = access;

    // Only the project owner may review.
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
            const Model = kind === 'task' ? Task : ChangeRequest;
            const item = await Model.findOne({ where: { id: itemId, archived: 0 }, raw: true, transaction, lock: transaction.LOCK.UPDATE });
            const taskId = kind === 'task' ? item?.id : item?.task_id;
            const task = taskId && await Task.findOne({ attributes: ['id', 'project_id', 'name'], where: { id: taskId }, raw: true, transaction });
            if (!item || task?.project_id !== id) {
                const error = new Error('This output is no longer available.');
                error.status = 404;
                throw error;
            }
            if (item.review_stage !== 'pm_review') {
                const error = new Error('This output was already reviewed. Refresh to see its current state.');
                error.status = 409;
                throw error;
            }
            const now = new Date();
            const nextStage = decision === 'approve' ? 'final_approved' : 'change_requested';
            await Model.update({ review_stage: nextStage, updated_at: now }, { where: { id: item.id }, transaction });
            let change = null;
            if (decision === 'change') {
                change = await ChangeRequest.create({
                    task_id: taskId, parent_change_id: kind === 'change' ? item.id : null, requester_id: req.user.id,
                    description: reason, status: 'pending', review_stage: 'not_started', archived: 0, created_at: now, updated_at: now
                }, { transaction });
            }
            if (kind === 'task') {
                await TaskReviewEvent.create({
                    task_id: taskId, reviewer_id: req.user.id, stage: 'pm_review', decision: decision === 'approve' ? 'approved' : 'change_requested',
                    reason, previous_stage: item.review_stage, new_stage: nextStage, reviewed_at: now
                }, { transaction });
            }
            const record = requestHistory(RequestHistory, id, req.user, transaction);
            await record(decision === 'approve' ? 'pmt_approved' : 'pmt_change_requested', {
                task_id: taskId, change_request_id: kind === 'change' ? item.id : change?.id ?? null,
                comments: reason, previousData: { review_stage: item.review_stage }, nextData: { review_stage: nextStage, change_request_id: change?.id ?? null }
            });
            return { review_stage: nextStage, change_request_id: change?.id ?? null };
        });
        console.info(JSON.stringify({ event: 'pmt_review', decision, kind, projectId: project.id, actorId: req.user.id }));
        res.json({ success: true, data: result });
    });

    return router;
}

module.exports = reviewRoutes;
