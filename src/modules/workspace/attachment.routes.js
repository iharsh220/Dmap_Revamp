const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { readId } = require('../../middleware/validation');

const maxPreviewBytes = 25 * 1024 * 1024;

function previewType(bytes) {
    if (bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) return 'application/pdf';
    if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
    if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg';
    if (['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6))) return 'image/gif';
    if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
    return null;
}

async function openAttachment(file, { uploadDir, legacyUploadDir }) {
    const storedPath = file.storage_path || '';
    let root = uploadDir;
    let relative = storedPath;
    if (file.legacy_source) {
        const marker = '/uploads/';
        const index = storedPath.indexOf(marker);
        root = legacyUploadDir;
        if (index < 0) return null;
        try {
            relative = decodeURIComponent(storedPath.slice(index + marker.length));
        } catch {
            return null;
        }
    } else if (!/^[a-f\d-]{36}$/i.test(relative)) {
        return null;
    }
    if (!root || !relative || path.isAbsolute(relative) || /[\\\0]/.test(relative) || relative.split('/').some(part => !part || part === '.' || part === '..')) {
        return null;
    }
    try {
        const realRoot = await fs.realpath(root);
        const resolved = await fs.realpath(path.join(realRoot, relative));
        const withinRoot = path.relative(realRoot, resolved);
        if (!withinRoot || withinRoot === '..' || withinRoot.startsWith('..' + path.sep) || path.isAbsolute(withinRoot)) return null;
        const stat = await fs.stat(resolved);
        return stat.isFile() ? await fs.open(resolved, 'r') : null;
    } catch (error) {
        if (['ENOENT', 'ENOTDIR'].includes(error.code)) return null;
        throw error;
    }
}

function attachmentRoutes({ Attachment, Task, ChangeRequest, Submission, Review }, { visibleProject }, storage) {
    const router = express.Router();

    router.get('/projects/:id/files/:fileId/preview', async (req, res) => {
        const projectId = readId(req.params, 'id', true);
        const id = readId(req.params, 'fileId', true);
        const { own } = await visibleProject(req, projectId, []);
        const missing = () => res.status(404).json({ success: false, error: 'File not found or unavailable for preview.' });
        const file = await Attachment.findOne({
            attributes: ['storage_path', 'legacy_source', 'context', 'task_id', 'change_request_id', 'submission_id'],
            where: { id, work_request_id: projectId, kind: 'file', upload_status: 'uploaded' }, raw: true
        });
        if (!file || (!own && file.context !== 'submission')) return missing();
        if (file.task_id && !await Task.findOne({
            attributes: ['id'], where: { id: file.task_id, project_id: projectId, archived: 0 }, raw: true
        })) return missing();
        if (file.change_request_id && !await ChangeRequest.findOne({
            attributes: ['id'], where: { id: file.change_request_id, task_id: file.task_id, archived: 0 }, raw: true
        })) return missing();
        if (file.context === 'submission') {
            const [submission, reviewed] = await Promise.all([
                Submission.findOne({
                    attributes: ['id', 'submitted_at', 'outcome'], where: { id: file.submission_id, work_request_id: projectId,
                        task_id: file.task_id, change_request_id: file.change_request_id }, raw: true
                }),
                Review.findOne({ attributes: ['id'], where: { work_request_id: projectId, submission_id: file.submission_id, stage: 'pmt' }, raw: true })
            ]);
            if (!submission) return missing();
            if (!reviewed) {
                const item = file.change_request_id ? await ChangeRequest.findByPk(file.change_request_id, {
                    attributes: ['shared_with_pmt_at'], raw: true
                }) : await Task.findByPk(file.task_id, { attributes: ['shared_with_pmt_at'], raw: true });
                // A later draft or revision must not inherit preview access from an earlier share.
                if (!['pending_pmt', 'approved'].includes(submission.outcome) ||
                    !item?.shared_with_pmt_at || !submission.submitted_at ||
                    new Date(submission.submitted_at) > new Date(item.shared_with_pmt_at)) return missing();
            }
        }

        const handle = await openAttachment(file, storage);
        if (!handle) return missing();
        try {
            const { size } = await handle.stat();
            if (size > maxPreviewBytes) {
                return res.status(413).json({ success: false, error: 'This file is larger than the 25 MB preview limit.' });
            }
            const bytes = Buffer.alloc(12);
            const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
            const type = previewType(bytes.subarray(0, bytesRead));
            if (!type) return res.status(415).json({ success: false, error: 'Preview supports PDF, PNG, JPEG, GIF and WebP files.' });
            res.set({
                'Content-Type': type, 'Content-Disposition': 'inline', 'Content-Length': String(size),
                'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'
            });
            await pipeline(handle.createReadStream({ start: 0, autoClose: false }), res);
        } finally {
            await handle.close();
        }
    });

    return router;
}

module.exports = attachmentRoutes;
