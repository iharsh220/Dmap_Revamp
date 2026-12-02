function apiErrors(error, req, res, next) {
    if (res.headersSent) return next(error);
    let status = error.status >= 400 && error.status < 500 ? error.status : 500;
    let message = status === 500 ? 'DMap could not complete the request.' : error.message;
    if (error.type === 'entity.parse.failed') message = 'Invalid JSON request.';
    if (error.name === 'MulterError') {
        status = 400;
        message = 'Upload up to five files, with a maximum of 10 MB per file.';
    }
    if (status === 500) {
        const cause = error.cause || error;
        console.error('Request failed', {
            method: req.method,
            path: req.path,
            operation: error.operation || 'request',
            type: cause.constructor?.name || cause.name || 'Error',
            code: cause.original?.code || cause.code || null
        });
    }
    res.status(status).json({ success: false, error: message });
}

module.exports = apiErrors;
