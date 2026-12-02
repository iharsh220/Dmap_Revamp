function requireRequesterEligibility(Department) {
    return async function checkDepartment(req, res, next) {
        const department = req.user.department_id == null ? null : await Department.findByPk(req.user.department_id, {
            attributes: ['department_name'],
            raw: true
        });
        if (department?.department_name?.trim().toLowerCase() === 'digilabs') {
            return res.status(403).json({ success: false, error: 'Digilabs department accounts cannot create requests.' });
        }
        next();
    };
}

module.exports = requireRequesterEligibility;
