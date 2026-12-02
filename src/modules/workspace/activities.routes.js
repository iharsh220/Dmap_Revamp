// Division activities: list, create, edit and archive.
const express = require('express');
const { Op, col, fn, where } = require('sequelize');
const { badRequest, readId, readText } = require('../../middleware/validation');
const { readDate, readUrl } = require('./helpers');

const audiences = ['MR', 'AM', 'RM', 'ZM', 'HO', 'ALL'];

function activityRoutes({ Activity }, access) {
    const router = express.Router();
    const { divisionsFor } = access;

    router.get('/activities', async (req, res) => {
        const search = readText(req.query, 'search', 100);
        const active = req.query.tab === 'archive' ? 0 : 1;
        const page = readId(req.query, 'page') || 1;
        const limit = 15;
        const base = { division_id: { [Op.in]: await divisionsFor(req.user.id) } };
        if (search) base[Op.and] = [where(fn('LOCATE', search, col('name')), { [Op.gt]: 0 })];
        let result;
        let other;
        try {
            [result, other] = await Promise.all([
                Activity.findAndCountAll({ where: { ...base, active }, order: [['id', 'DESC']], limit, offset: (page - 1) * limit, raw: true }),
                Activity.count({ where: { ...base, active: active ? 0 : 1 } })
            ]);
        } catch (error) {
            if (error.original?.code === 'ER_NO_SUCH_TABLE') {
                return res.status(409).json({ success: false, error: 'Activity setup is pending. Contact your DMap administrator.' });
            }
            throw error;
        }
        const counts = active ? { active: result.count, archive: other } : { active: other, archive: result.count };
        res.json({ success: true, data: result.rows, counts, pagination: { total: result.count, total_pages: Math.ceil(result.count / limit) } });
    });

    async function readActivity(req, divisions, partial = false) {
        const body = req.body ?? {};
        const data = {};
        const take = (field, value) => { if (!partial || body[field] !== undefined) data[field] = value(); };
        take('name', () => readText(body, 'name', 255, true));
        take('audience', () => {
            const value = readText(body, 'audience', 12, true);
            if (!audiences.includes(value)) throw badRequest('Select who can see this activity.');
            return value;
        });
        take('starts_on', () => readDate(body, 'starts_on', true));
        take('ends_on', () => readDate(body, 'ends_on', true));
        take('activity_url', () => readUrl(body, 'activity_url', true));
        take('data_url', () => readUrl(body, 'data_url'));
        take('description', () => readText(body, 'description', 4000));
        take('remarks', () => readText(body, 'remarks', 4000));
        take('active', () => {
            if (body.active === undefined) return 1;
            if (![true, false, 0, 1, '0', '1'].includes(body.active)) throw badRequest('Select a valid status.');
            return Number(body.active === true || body.active === 1 || body.active === '1');
        });
        if (!partial || body.division_id !== undefined) {
            const division = body.division_id === undefined ? divisions[0] : readId({ division_id: String(body.division_id) }, 'division_id', true);
            if (!divisions.includes(division)) throw badRequest('Select one of your divisions.');
            data.division_id = division;
        }
        return data;
    }

    router.post('/activities', async (req, res) => {
        const divisions = await divisionsFor(req.user.id);
        if (!divisions.length) return res.status(403).json({ success: false, error: 'Your account is not linked to a division yet.' });
        const data = await readActivity(req, divisions);
        if (data.ends_on < data.starts_on) throw badRequest('The end date must be on or after the start date.');
        const activity = await Activity.create({ ...data, created_by: req.user.id });
        res.status(201).json({ success: true, data: { id: activity.id } });
    });

    router.patch('/activities/:id', async (req, res) => {
        const id = readId(req.params, 'id', true);
        const divisions = await divisionsFor(req.user.id);
        const current = await Activity.findOne({ where: { id, division_id: { [Op.in]: divisions } }, raw: true });
        if (!current) return res.status(404).json({ success: false, error: 'Activity not found.' });
        const data = await readActivity(req, divisions, true);
        const starts = data.starts_on ?? current.starts_on;
        const ends = data.ends_on ?? current.ends_on;
        if (starts && ends && String(ends) < String(starts)) throw badRequest('The end date must be on or after the start date.');
        await Activity.update(data, { where: { id } });
        res.json({ success: true });
    });

    return router;
}

module.exports = activityRoutes;
