const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { badRequest, readText } = require('../../middleware/validation');

const { findManagers } = require('./repository');
const requestHistory = require('./history');

async function readBrief(body, BriefOption, transaction) {
    const value = readText(body, 'about_project', 4000);
    if (!value) return null;
    let brief;
    try { brief = JSON.parse(value); } catch { throw badRequest('The project brief is invalid.'); }
    const options = await BriefOption.findAll({ attributes: ['type', 'category'], raw: true, transaction });
    const result = {};
    for (const type of ['output_devices', 'target_audience']) {
        const allowed = new Set(options.filter(row => row.type === type).map(row => row.category));
        if (!Array.isArray(brief?.[type]) || brief[type].some(item => !allowed.has(item))) {
            throw badRequest('Select valid options for the project brief.');
        }
        result[type] = [...new Set(brief[type])];
    }
    return result;
}

function workRequestService({ db, models, uploadDir }) {
    const { WorkRequest, ProjectReference, BriefOption, RequestManager, RequestHistory, RequestDocument } = models;
    async function create(user, input, files = []) {
        const { project, brand, description, remarks, requestType, projectType, priority, body } = input;
        const savedFiles = [];
        let requestIdAwaitingCommit = null;
        try {
            return await db.transaction(async transaction => {
                const managers = await findManagers(models, requestType, transaction);
                if (!managers.length) throw badRequest('No active manager or creative lead is assigned to this request type.');
                if (projectType && !(await ProjectReference.findOne({
                    attributes: ['id'], where: { project_id: projectType, request_id: requestType }, transaction
                }))) {
                    throw badRequest('Select a project type that belongs to this request type.');
                }
                const brief = await readBrief(body, BriefOption, transaction);
                const inputData = {
                    project_name: project, brand, request_type_id: requestType, project_id: projectType,
                    description, priority, remarks
                };
                const request = await WorkRequest.create({
                    ...inputData, about_project: brief ? JSON.stringify(brief) : null, user_id: user.id,
                    status: 'pending', requested_at: new Date(), notification_alert: 1
                }, { transaction });
                const record = requestHistory(RequestHistory, request.id, user, transaction);
                await record('created', { new_status: request.status, nextData: { ...inputData, about_project: brief } });
                await RequestManager.bulkCreate(managers.map(manager => ({
                    work_request_id: request.id, manager_id: manager.id
                })), { transaction });
                for (const manager of managers) {
                    await record('manager_assigned', {
                        related_manager_id: manager.id, related_user_name: manager.name,
                        nextData: { manager_id: manager.id }
                    });
                }

                for (const file of files) {
                    const key = randomUUID();
                    const filename = path.join(uploadDir, key);
                    const handle = await fs.open(filename, 'wx', 0o600);
                    savedFiles.push(filename);
                    try {
                        await handle.writeFile(file.buffer);
                    } finally {
                        await handle.close();
                    }
                    const document = await RequestDocument.create({
                        work_request_id: request.id, document_name: file.originalname.slice(0, 255),
                        document_path: key, document_type: file.mimetype.slice(0, 255),
                        document_size: file.size, status: 'uploaded'
                    }, { transaction });
                    await record('document_uploaded', {
                        comments: document.document_name,
                        nextData: { document_id: document.id, name: document.document_name,
                            type: document.document_type, size: document.document_size }
                    });
                }
                requestIdAwaitingCommit = request.id;
                return { id: request.id, status: request.status };
            });
        } catch (error) {
            if (requestIdAwaitingCommit !== null) {
                console.error('PMT request commit outcome needs reconciliation', { requestId: requestIdAwaitingCommit });
            } else {
                const cleanup = await Promise.allSettled(savedFiles.map(file => fs.rm(file, { force: true })));
                if (cleanup.some(result => result.status === 'rejected')) console.error('PMT upload cleanup failed.');
            }
            throw error;
        }
    }
    return { create };
}

module.exports = workRequestService;
