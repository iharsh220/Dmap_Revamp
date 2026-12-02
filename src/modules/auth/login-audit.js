const { isIP } = require('node:net');

function recordLogin(LoginAudit, req, outcome, userId = null) {
    const address = req.ip || req.socket.remoteAddress || '';
    const ip = address.startsWith('::ffff:') && isIP(address.slice(7)) === 4 ? address.slice(7) : address;
    return LoginAudit.create({
        user_id: userId,
        outcome,
        ip_address: isIP(ip) ? ip : null,
        occurred_at: new Date()
    });
}

module.exports = recordLogin;
