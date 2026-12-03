const express = require('express');
const multer = require('multer');
const { badRequest, readText, readId } = require('../../middleware/validation');
const { priorities, requestFilters } = require('../../middleware/request-filters');
const { planningOptions, validateDeliveryDate } = require('./planning');
const workRequestService = require('./service');
const { listRequests } = require('./repository');
const requireRequesterEligibility = require('../../middleware/requester-eligibility');
const { uploadLimit } = require('../../middleware/rate-limits');

function validateCreate(req, _res, next) {
    const body = req.body ?? {};
    const project = readText(body, 'project_name', 255, true);
    const brand = readText(body, 'brand', 100);
    const description = readText(body, 'description', 12000, true);
    const remarks = readText(body, 'remarks', 12000);
    const requestType = readId(body, 'request_type_id', true);
    const projectType = readId(body, 'project_id');
    const priority = readText(body, 'priority', 10) || 'medium';
    if (!priorities.includes(priority)) throw badRequest('Select a valid priority.');
    const requestedAt = new Date();
    const deliveryDate = validateDeliveryDate(readText(body, 'requested_delivery_date', 10, true), priority, requestedAt);
    req.requestInput = { body, project, brand, description, remarks, requestType, projectType, priority, deliveryDate, requestedAt };
    next();
}

function requestRoutes({ db, models, uploadDir }) {
    const router = express.Router();
    const service = workRequestService({ db, models, uploadDir });
    const upload = multer({
        storage: multer.memoryStorage(),
        limits: { files: 5, fileSize: 10 * 1024 * 1024, fields: 9, fieldSize: 65536, parts: 15 }
    });

    router.get('/request-types', async (_req, res) => {
        const rows = await models.RequestType.findAll({ order: [['request_type', 'ASC'], ['id', 'ASC']], raw: true });
        const data = Object.groupBy(rows, row => row.request_type);
        res.json({ success: true, data });
    });

    router.get('/work-requests/project-types', async (req, res) => {
        const id = readId(req.query, 'request_type_id', true);
        const references = await models.ProjectReference.findAll({
            attributes: ['project_id'], where: { request_id: id }, raw: true
        });
        const data = await models.ProjectType.findAll({
            where: { id: references.map(row => row.project_id) }, order: [['project_type', 'ASC']], raw: true
        });
        res.json({ success: true, data });
    });

    router.get('/work-requests/about-project-options', async (_req, res) => {
        const rows = await models.BriefOption.findAll({ attributes: ['type', 'category'], order: [['category', 'ASC']], raw: true });
        const data = Object.fromEntries(['output_devices', 'target_audience'].map(type =>
            [type, rows.filter(row => row.type === type).map(row => row.category)]));
        res.json({ success: true, data: { ...data, planning: planningOptions() } });
    });

    router.get('/work-requests/my-requests', requestFilters, async (req, res) => {
        const result = await listRequests(models, req.user.id, req.requestFilters);
        res.json({ success: true, ...result });
    });

    router.post('/work-requests', uploadLimit, requireRequesterEligibility(models.Department), upload.array('documents', 5), validateCreate, async (req, res) => {
        const workRequest = await service.create(req.user, req.requestInput, req.files);
        res.status(201).json({ success: true, data: { workRequest } });
    });

    return router;
}

module.exports = requestRoutes;
