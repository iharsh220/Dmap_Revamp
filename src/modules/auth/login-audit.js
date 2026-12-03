const { requestIp } = require('./account-audit');

function recordLogin(LoginAudit, req, outcome, userId = null) {
    return LoginAudit.create({
        user_id: userId,
        outcome,
        ip_address: requestIp(req),
        occurred_at: new Date()
    });
}

module.exports = recordLogin;
