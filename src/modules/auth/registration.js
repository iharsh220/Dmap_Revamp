const { pendingEmailSeconds } = require('./email-queue');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('node:crypto');
const { Op, UniqueConstraintError } = require('sequelize');

function registrationRoutes(router, options) {
    const { User, Department, Division, JobRole, Designation, DesignationDepartment, DesignationJobRole,
        Location, UserDivision, redis, delivery, logAuth, record, digest, newToken, sendLink, enqueueEmail, consume,
        emailLimit, tokenLimit, unavailable, reject, validEmail, normalizeEmail, validPassword } = options;
    const verificationSeconds = 300;
    const flowKey = token => 'dmap:registration:' + digest(token);
    const isToken = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
    const active = { is_active: 1 };
    const selectableRole = { ...active, workflow_role: { [Op.notIn]: ['manager', 'admin'] } };
    const readFlow = async token => isToken(token) ? JSON.parse(await redis.get(flowKey(token)) || 'null') : null;

    router.post('/register', emailLimit, async (req, res) => {
        const email = normalizeEmail(req.body?.email);
        if (!validEmail(email) || !email.endsWith('@alembic.co.in')) {
            await record(req, 'registration_email', 'rejected');
            return reject(res, 'Only @alembic.co.in email addresses can register.');
        }
        if (!delivery) {
            await record(req, 'registration_email', 'skipped');
            return unavailable(res, 'Account email delivery is currently unavailable. Contact your DMap administrator.');
        }
        if (await User.findOne({ attributes: ['id'], where: { email } })) {
            await record(req, 'registration_email', 'rejected');
            return reject(res, 'An account already exists for this email. Sign in or reset your password.', 409);
        }
        const flowId = randomUUID();
        await record(req, 'registration_email', 'requested', { flowId });
        const token = newToken();
        const key = flowKey(token);
        try {
            await redis.set(key, JSON.stringify({ email, flowId, verified: false }), { EX: pendingEmailSeconds });
            await sendLink(req, 'registration_email', { flowId }, 'verify', email, { key }, 'Verify your DMap account',
                'Open this link within 5 minutes to verify your email, then return to registration to complete your profile.', verificationSeconds);
        } catch {
            await redis.del(key).catch(() => {});
            await record(req, 'registration_email', 'failed', { flowId });
            return unavailable(res, 'Could not queue the verification email. Please try again later.');
        }
        res.status(202).json({ success: true, registrationToken: token });
    });

    router.post('/verify-registration', tokenLimit, async (req, res) => {
        const verification = await consume('verify', req.body?.token);
        if (!verification?.key) {
            await record(req, 'registration_verify', 'rejected');
            return reject(res, 'This link is invalid or expired. Request a new email.');
        }
        const flow = JSON.parse(await redis.get(verification.key) || 'null');
        if (!flow || !await redis.set(verification.key, JSON.stringify({ ...flow, verified: true }), { XX: true, EX: 3600 })) {
            await record(req, 'registration_verify', 'rejected', { flowId: flow?.flowId });
            return reject(res, 'This registration expired. Request a new email.');
        }
        await record(req, 'registration_verify', 'success', { flowId: flow.flowId });
        res.json({ success: true });
    });

    router.post('/registration-status', async (req, res) => {
        const flow = await readFlow(req.body?.registrationToken);
        if (!flow) return reject(res, 'Registration expired. Request a new verification email.', 410);
        res.json({ success: true, verified: flow.verified, expiresAt: flow.expiresAt });
    });

    router.post('/registration-options', tokenLimit, async (req, res) => {
        if (!(await readFlow(req.body?.registrationToken))?.verified) return reject(res, 'Verify your email first.', 403);
        const [departments, divisions, designations, memberships, mappings, roles, locations] = await Promise.all([
            Department.findAll({ attributes: ['id', 'department_name'], where: active, raw: true }),
            Division.findAll({ attributes: ['id', 'name', 'department_id'], where: active, raw: true }),
            Designation.findAll({ attributes: ['id', 'name'], where: active, raw: true }),
            DesignationDepartment.findAll({ attributes: ['department_id', 'designation_id'], raw: true }),
            DesignationJobRole.findAll({ attributes: ['department_id', 'designation_id', 'job_role_id'], raw: true }),
            JobRole.findAll({ attributes: ['id', 'department_id'], where: selectableRole, raw: true }),
            Location.findAll({ attributes: ['id', 'name'], where: active, raw: true })
        ]);
        const allowed = mappings.filter(mapping => roles.some(role => role.id === mapping.job_role_id &&
            (role.department_id == null || role.department_id === mapping.department_id)))
            .filter(mapping => memberships.some(link => link.department_id === mapping.department_id && link.designation_id === mapping.designation_id));
        const grouped = Map.groupBy(allowed, mapping => mapping.department_id + ':' + mapping.designation_id);
        const combinations = [...grouped.values()].filter(group => group.length === 1)
            .map(([{ department_id, designation_id }]) => ({ department_id, designation_id }));
        res.json({ success: true, data: { departments, divisions, designations, locations, combinations } });
    });

    router.post('/complete-registration', tokenLimit, async (req, res) => {
        const body = req.body ?? {};
        const flow = await readFlow(body.registrationToken);
        if (!flow?.verified) {
            await record(req, 'registration_complete', 'rejected', { flowId: flow?.flowId });
            return reject(res, 'Verify your email first.', 403);
        }
        const { name, password, phone } = body;
        const { department_id, designation_id, location_id, division_id } = body;
        const validId = id => Number.isSafeInteger(id) && id > 0;
        if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !validPassword(password) ||
            typeof phone !== 'string' || !/^\+?[\d]{7,14}$/.test(phone) ||
            ![department_id, designation_id, location_id, division_id].every(validId)) {
            await record(req, 'registration_complete', 'rejected', { flowId: flow.flowId });
            return reject(res, 'Enter valid profile details, select a division and use a password of 12 characters or more (up to 72 bytes).');
        }
        try {
            const account = await User.sequelize.transaction(async transaction => {
                const exists = (model, where, attributes = ['id']) => model.findOne({ attributes, where, transaction, raw: true });
                const [department, designation, link, location, division, mappings] = await Promise.all([
                    exists(Department, { ...active, id: department_id }, ['department_name']), exists(Designation, { ...active, id: designation_id }, ['name']),
                    exists(DesignationDepartment, { department_id, designation_id }), exists(Location, { ...active, id: location_id }, ['name']),
                    exists(Division, { ...active, department_id, id: division_id }, ['name']),
                    DesignationJobRole.findAll({ attributes: ['job_role_id'], where: { department_id, designation_id }, transaction, raw: true })
                ]);
                if (!department || !designation || !link || !location || !division) return null;
                const roles = await JobRole.findAll({ attributes: ['id'], where: {
                    ...selectableRole, id: mappings.map(mapping => mapping.job_role_id),
                    [Op.or]: [{ department_id }, { department_id: null }]
                }, limit: 2, raw: true, transaction });
                if (roles.length !== 1) return null;
                const user = await User.create({ email: flow.email, name: name.trim(), password: await bcrypt.hash(password, 12),
                    phone, department_id, designation_id, location_id, job_role_id: roles[0].id,
                    email_verified_status: 1, account_status: 'active', password_changed_at: new Date()
                }, { transaction });
                await UserDivision.create({ user_id: user.id, division_id }, { transaction });
                await record(req, 'registration_complete', 'success', { userId: user.id, flowId: flow.flowId, transaction });
                return { id: user.id, details: {
                    name: name.trim(), email: flow.email, phone, department: department.department_name,
                    designation: designation.name, location: location.name, division: division.name
                } };
            });
            if (!account) {
                await record(req, 'registration_complete', 'rejected', { flowId: flow.flowId });
                return reject(res, 'Select a valid department, designation, location and division combination.');
            }
            const { id, details } = account;
            await redis.del(flowKey(body.registrationToken)).catch(() => {});
            logAuth('registration_completed', id);
            const audit = { userId: id, flowId: flow.flowId };
            // The account is already committed. A welcome email failure should not make signup look unsuccessful.
            try {
                await record(req, 'welcome_email', delivery ? 'requested' : 'skipped', audit);
                if (delivery) {
                    try {
                        await enqueueEmail(req, 'welcome_email', audit, {
                            to: flow.email, subject: 'Welcome to D-Map', mode: 'welcome', profile: details,
                            instruction: 'Hi ' + name.trim() + ', your D-Map account is active. Sign in with your work email.'
                        });
                    } catch {
                        await record(req, 'welcome_email', 'failed', audit);
                    }
                }
            } catch {
                logAuth('welcome_email_audit_failed', id);
            }
            res.json({ success: true, message: 'Your account is active. You can sign in now.' });
        } catch (error) {
            if (error instanceof UniqueConstraintError) return reject(res, 'This email already has an account. Sign in instead.', 409);
            throw error;
        }
    });
}

module.exports = registrationRoutes;
