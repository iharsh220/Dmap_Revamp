const { Op } = require('sequelize');
const resolveWorkspace = require('../auth/workspace');

const dateFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
});

function todayInIndia(now = new Date()) {
    const parts = Object.fromEntries(dateFormat.formatToParts(now).map(({ type, value }) => [type, value]));
    return [parts.year, parts.month, parts.day].join('-');
}

function delegationService(models, { teammateIds }) {
    const { ReviewDelegation, User } = models;

    async function candidates(userId) {
        const ids = (await teammateIds(userId)).filter(id => id !== userId);
        const teammates = await User.findAll({
            attributes: ['id', 'name', 'department_id', 'job_role_id', 'designation_id'],
            where: { id: { [Op.in]: ids }, account_status: 'active', email_verified_status: 1 },
            order: [['name', 'ASC'], ['id', 'ASC']], raw: true
        });
        const departments = await models.Department.findAll({
            attributes: ['id', 'department_name'], where: { id: { [Op.in]: [...new Set(teammates.map(user => user.department_id).filter(Boolean))] } }, raw: true
        });
        const internal = new Set(departments.filter(department => department.department_name.trim().toLowerCase() === 'digilabs').map(department => department.id));
        return teammates.filter(teammate => !internal.has(teammate.department_id));
    }

    function activeOn() {
        const today = todayInIndia();
        return { starts_on: { [Op.lte]: today }, ends_on: { [Op.gte]: today }, revoked_at: null };
    }

    async function activeFor(user, requesterId, transaction) {
        if (user.id === requesterId || await resolveWorkspace(user, models) !== 'pmt') return null;
        const delegation = await ReviewDelegation.findOne({
            attributes: ['id'], where: { ...activeOn(), requester_id: requesterId, delegate_id: user.id },
            order: [['id', 'DESC']], raw: true, transaction, lock: transaction?.LOCK.UPDATE
        });
        return delegation && (await teammateIds(user.id)).includes(requesterId) ? delegation : null;
    }

    async function incoming(user) {
        if (await resolveWorkspace(user, models) !== 'pmt') return [];
        const peers = (await teammateIds(user.id)).filter(id => id !== user.id);
        if (!peers.length) return [];
        return ReviewDelegation.findAll({
            attributes: ['requester_id', 'note', 'ends_on'],
            where: { ...activeOn(), delegate_id: user.id, requester_id: { [Op.in]: peers } }, raw: true
        });
    }
    return { candidates, activeFor, incoming };
}

module.exports = { delegationService, todayInIndia };
