function badRequest(message) {
    return Object.assign(new Error(message), { status: 400 });
}

function readText(body, field, max, required = false) {
    const value = body[field];
    if (value == null && !required) return null;
    if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > max) {
        throw badRequest('Check the ' + field.replaceAll('_', ' ') + ' field.');
    }
    return value.trim() || null;
}

function readId(body, field, required = false) {
    const value = readText(body, field, 10, required);
    if (value === null) return null;
    if (!/^[1-9]\d*$/.test(value) || Number(value) > 2147483647) {
        throw badRequest('Select a valid ' + field.replace('_id', '').replaceAll('_', ' ') + '.');
    }
    return Number(value);
}

module.exports = { badRequest, readText, readId };
