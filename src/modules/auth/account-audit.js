const { isIP } = require('node:net');

function requestIp(req) {
    const address = req.ip || req.socket.remoteAddress || '';
    const ip = address.startsWith('::ffff:') && isIP(address.slice(7)) === 4 ? address.slice(7) : address;
    return isIP(ip) ? ip : null;
}

function accountAudit(AccountEvent) {
    return function record(req, action, outcome, { userId = null, flowId = null, transaction } = {}) {
        return AccountEvent.create({
            user_id: userId, flow_id: flowId, action, outcome, ip_address: requestIp(req), occurred_at: new Date()
        }, { transaction });
    };
}

module.exports = { accountAudit, requestIp };
