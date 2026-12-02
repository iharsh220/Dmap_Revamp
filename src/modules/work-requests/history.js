function requestHistory(RequestHistory, requestId, actor, transaction) {
    return function record(action, { nextData, previousData, ...details } = {}) {
        const now = new Date();
        return RequestHistory.create({
            ...details, action, work_request_id: requestId,
            actor_id: actor.id, actor_name: actor.name, actor_type: 'user',
            previous_data: previousData === undefined ? null : JSON.stringify(previousData),
            next_data: nextData === undefined ? null : JSON.stringify(nextData),
            created_at: now, updated_at: now
        }, { transaction });
    };
}

module.exports = requestHistory;
