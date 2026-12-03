const { badRequest } = require('../../middleware/validation');

const plans = { low: 7, medium: 5, high: 3, critical: 2 };
const indiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });

function workingDay(date) {
    return date.getUTCDay() !== 0 && date.getUTCDay() !== 6;
}

function planningOptions(now = new Date()) {
    const parts = Object.fromEntries(indiaDate.formatToParts(now).map(({ type, value }) => [type, value]));
    const today = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
    return Object.fromEntries(Object.entries(plans).map(([priority, workingDays]) => {
        const date = new Date(today);
        let remaining = workingDays;
        while (remaining > 0) {
            date.setUTCDate(date.getUTCDate() + 1);
            if (workingDay(date)) remaining--;
        }
        return [priority, { working_days: workingDays, earliest_date: date.toISOString().slice(0, 10) }];
    }));
}

function validateDeliveryDate(value, priority, now) {
    const date = new Date(value + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        throw badRequest('Select a valid requested delivery date.');
    }
    const { earliest_date: earliest } = planningOptions(now)[priority];
    if (value < earliest) throw badRequest('Choose a requested delivery date on or after ' + earliest + '.');
    if (!workingDay(date)) throw badRequest('Choose a weekday for the requested delivery date.');
    return value;
}

module.exports = { planningOptions, validateDeliveryDate };
