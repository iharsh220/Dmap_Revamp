// Writes one append-only row to activity_logs. Every workflow step calls this inside the same
// transaction as the business change, so history and data always commit (or fail) together.
function activityLogger(ActivityLog, workRequestId, actor, transaction, { actorRole = 'pmt' } = {}) {
    return function log(action, {
        entity = 'work_request', taskId = null, changeRequestId = null, submissionId = null,
        fromStatus = null, toStatus = null, fromReviewStage = null, toReviewStage = null,
        relatedUserId = null, comment = null, details = null
    } = {}) {
        return ActivityLog.create({
            work_request_id: workRequestId, task_id: taskId, change_request_id: changeRequestId, submission_id: submissionId,
            entity, action, actor_id: actor?.id ?? null, actor_role: actor ? actorRole : 'system', actor_name: actor?.name ?? null,
            from_status: fromStatus, to_status: toStatus, from_review_stage: fromReviewStage, to_review_stage: toReviewStage,
            related_user_id: relatedUserId, comment, details, created_at: new Date()
        }, { transaction });
    };
}

module.exports = activityLogger;
