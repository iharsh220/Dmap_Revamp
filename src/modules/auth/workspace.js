async function resolveWorkspace(user, { Department, JobRole }) {
    const department = user.department_id == null ? null : await Department.findByPk(user.department_id, {
        attributes: ['department_name'], raw: true
    });
    if (department?.department_name?.trim().toLowerCase() !== 'digilabs') return 'pmt';

    const role = user.job_role_id == null ? null : await JobRole.findByPk(user.job_role_id, {
        attributes: ['workflow_role'], raw: true
    });
    return role?.workflow_role === 'manager' ? 'manager' : 'user';
}

module.exports = resolveWorkspace;
