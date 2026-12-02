// Input readers and parsing shared by workspace routes.
const { badRequest, readText } = require('../../middleware/validation');

function parseJson(value) {
    if (value == null || typeof value === 'object') return value ?? null;
    try { return JSON.parse(value); } catch { return null; }
}

function readDate(body, field, required = false) {
    const value = readText(body, field, 10, required);
    if (value === null) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value + 'T00:00:00Z'))) {
        throw badRequest('Select a valid ' + field.replaceAll('_', ' ') + '.');
    }
    return value;
}

function readUrl(body, field, required = false) {
    const value = readText(body, field, 500, required);
    if (value === null) return null;
    let url;
    try { url = new URL(value); } catch { url = null; }
    if (!url || !['http:', 'https:'].includes(url.protocol)) throw badRequest('Enter a valid ' + field.replaceAll('_', ' ') + ' starting with http:// or https://.');
    return value;
}

module.exports = { parseJson, readDate, readUrl };
