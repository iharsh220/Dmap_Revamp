const express = require('express');
const { Op } = require('sequelize');
const { badRequest, readId, readText } = require('../../middleware/validation');
const resolveWorkspace = require('../auth/workspace');
const { awaitingReview } = require('../work-requests/repository');
const { readDate } = require('./helpers');
const { todayInIndia } = require('./delegation');

function delegationRoutes(models, db, service) {
    const { User, Designation, WorkRequest, ReviewDelegation } = models;
    const router = express.Router();

    async function requirePmt(req, res, next) {
        if (await resolveWorkspace(req.user, models) !== 'pmt') return res.status(403).json({ success: false, error: 'Stand-ins are available in the PMT workspace.' });
        next();
    }
    const current = requesterId => ({ requester_id: requesterId, ends_on: { [Op.gte]: todayInIndia() }, revoked_at: null });

    router.get('/profile/stand-in', requirePmt, async (req, res) => {
        const schedule = await ReviewDelegation.findOne({
            where: current(req.user.id), order: [['id', 'DESC']], raw: true
        });
        const delegate = schedule && await User.findByPk(schedule.delegate_id, { attributes: ['name'], raw: true });
        res.json({ success: true, data: { today: todayInIndia(), schedule: schedule ? { ...schedule, delegate_name: delegate?.name } : null } });
    });

    router.get('/profile/stand-in/options', requirePmt, async (req, res) => {
        const teammates = await service.candidates(req.user.id);
        const designations = await Designation.findAll({
            attributes: ['id', 'name'], where: { id: { [Op.in]: [...new Set(teammates.map(user => user.designation_id).filter(Boolean))] } }, raw: true
        });
        const names = new Map(designations.map(designation => [designation.id, designation.name]));
        res.json({ success: true, data: teammates.map(user => ({ id: user.id, name: user.name, designation: names.get(user.designation_id) || null })) });
    });

    router.put('/profile/stand-in', requirePmt, async (req, res) => {
        const body = req.body ?? {};
        const delegate = readId(body, 'delegate_id', true);
        const start = readDate(body, 'starts_on', true);
        const end = readDate(body, 'ends_on', true);
        const today = todayInIndia();
        if ([start, end].some(date => new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date) || start < today || end < start) {
            throw badRequest('Choose valid away dates starting today or later.');
        }
        const note = readText(body, 'note', 1000);
        if (!(await service.candidates(req.user.id)).some(user => user.id === delegate)) throw badRequest('Choose an active PMT colleague from your division.');
        await db.transaction(async transaction => {
            await User.findByPk(req.user.id, { attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE });
            await ReviewDelegation.update({ revoked_at: new Date() }, { where: current(req.user.id), transaction });
            await ReviewDelegation.create({
                requester_id: req.user.id, delegate_id: delegate, starts_on: start, ends_on: end, note, created_at: new Date()
            }, { transaction });
        });
        res.json({ success: true });
    });

    router.delete('/profile/stand-in', requirePmt, async (req, res) => {
        await db.transaction(async transaction => {
            await User.findByPk(req.user.id, { attributes: ['id'], transaction, lock: transaction.LOCK.UPDATE });
            await ReviewDelegation.update({ revoked_at: new Date() }, { where: current(req.user.id), transaction });
        });
        res.json({ success: true });
    });

    router.get('/delegated-reviews', async (req, res) => {
        const page = readId(req.query, 'page') || 1;
        const delegates = await service.incoming(req.user);
        if (!delegates.length) return res.json({ success: true, data: [], total: 0 });
        const byRequester = new Map(delegates.map(delegate => [delegate.requester_id, delegate]));
        const { rows, count } = await WorkRequest.findAndCountAll({
            attributes: ['id', 'user_id', 'project_name'],
            where: { user_id: { [Op.in]: [...byRequester.keys()] }, is_deleted: 0,
                status: { [Op.in]: ['accepted', 'assigned', 'in_progress'] }, [Op.and]: awaitingReview },
            include: [{ model: User, as: 'requester', attributes: ['name'] }],
            order: [['id', 'DESC']], limit: 15, offset: (page - 1) * 15, raw: true
        });
        const data = rows.map(project => ({
            id: project.id, project_name: project.project_name, requester_name: project['requester.name'],
            note: byRequester.get(project.user_id)?.note, ends_on: byRequester.get(project.user_id)?.ends_on
        }));
        res.json({ success: true, data, total: count });
    });

    return router;
}

module.exports = delegationRoutes;
