const { badRequest, readId, readText } = require('./validation');

const statuses = ['draft', 'pending', 'accepted', 'assigned', 'in_progress', 'completed', 'rejected', 'deferred', 'cancelled'];
const projectTabs = {
    inprogress: ['accepted', 'assigned', 'in_progress'],
    pending: ['pending'],
    completed: ['completed', 'cancelled'],
    all: statuses
};
const priorities = ['low', 'medium', 'high', 'critical'];

function requestFilters(req, _res, next) {
    const query = req.query;
    const status = readText(query, 'status', 20);
    const tab = readText(query, 'tab', 10);
    if (tab && !Object.hasOwn(projectTabs, tab)) throw badRequest('Select a valid project tab.');
    const priority = readText(query, 'priority', 10);
    const sort = readText(query, 'sort', 10) || 'newest';
    if (status && !statuses.includes(status)) throw badRequest('Select a valid status.');
    if (priority && !priorities.includes(priority)) throw badRequest('Select a valid priority.');
    if (!['newest', 'oldest'].includes(sort)) throw badRequest('Select a valid sort order.');
    req.requestFilters = {
        status, tab, projectStatuses: tab ? projectTabs[tab] : null, priority, sort,
        page: readId(query, 'page') || 1,
        limit: Math.min(readId(query, 'limit') || 15, 50),
        search: readText(query, 'search', 100),
        requestType: readId(query, 'request_type_id')
    };
    next();
}

module.exports = { priorities, requestFilters };
