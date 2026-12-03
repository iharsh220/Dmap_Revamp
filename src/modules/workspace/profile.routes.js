// Signed-in user's profile with department, role and divisions.
const express = require('express');
const { version } = require('../../../package.json');
const { Op } = require('sequelize');

function profileRoutes({ User, Division, Department, JobRole, Designation }, access) {
    const router = express.Router();
    const { divisionsFor } = access;

    router.get('/profile', async (req, res) => {
        const user = await User.findByPk(req.user.id, {
            attributes: ['name', 'email', 'department_id', 'job_role_id', 'designation_id'], raw: true
        });
        if (!user) return res.status(404).json({ success: false, error: 'Profile not found.' });
        const [department, role, divisions, designation] = await Promise.all([
            user.department_id ? Department.findByPk(user.department_id, { attributes: ['department_name'], raw: true }) : null,
            user.job_role_id ? JobRole.findByPk(user.job_role_id, { attributes: ['name'], raw: true }) : null,
            divisionsFor(req.user.id).then(ids => Division.findAll({ where: { id: { [Op.in]: ids } }, raw: true })),
            user.designation_id ? Designation.findByPk(user.designation_id, { attributes: ['name'], raw: true }) : null
        ]);
        res.json({ success: true, data: {
            name: user.name, email: user.email, department: department?.department_name, role: role?.name,
            designation: designation?.name, version,
            divisions: divisions.map(division => division.name),
            division_options: divisions.map(division => ({ id: division.id, name: division.name }))
        } });
    });

    return router;
}

module.exports = profileRoutes;
