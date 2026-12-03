// Sequelize models for the DMap 3 schema (database/schema.sql).
// Model attribute names stay stable for the app code; `field` maps them to the new columns.
const { DataTypes: T } = require('sequelize');

function defineModels(db) {
    const define = (name, tableName, fields, options = {}) => db.define(name, {
        id: { type: T.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
        ...fields
    }, { tableName, timestamps: false, ...options });
    const field = (type, name) => ({ type, field: name });

    // ---------------------------------------------------------------- organisation
    const Department = define('Department', 'departments', { department_name: field(T.STRING(100), 'name'), is_active: T.TINYINT });
    const Division = define('Division', 'divisions', { department_id: T.INTEGER.UNSIGNED, name: T.STRING(100), is_active: T.TINYINT });
    const JobRole = define('JobRole', 'job_roles', { name: T.STRING(100), workflow_role: T.STRING(20), department_id: T.INTEGER.UNSIGNED, is_active: T.TINYINT });
    const Designation = define('Designation', 'designations', { name: T.STRING(100), is_active: T.TINYINT });
    const Location = define('Location', 'locations', { name: T.STRING(100), is_active: T.TINYINT });
    const DesignationDepartment = define('DesignationDepartment', 'designation_departments', { designation_id: T.INTEGER.UNSIGNED, department_id: T.INTEGER.UNSIGNED });
    const DesignationJobRole = define('DesignationJobRole', 'designation_job_roles', { designation_id: T.INTEGER.UNSIGNED, department_id: T.INTEGER.UNSIGNED, job_role_id: T.INTEGER.UNSIGNED });
    const User = define('User', 'users', {
        name: T.STRING(100), email: T.STRING(100), phone: T.STRING(15), password: field(T.STRING(255), 'password_hash'),
        department_id: T.INTEGER.UNSIGNED, job_role_id: T.INTEGER.UNSIGNED, designation_id: T.INTEGER.UNSIGNED, location_id: T.INTEGER.UNSIGNED,
        email_verified_status: field(T.TINYINT, 'email_verified'), account_status: T.STRING(20),
        lock_until: field(T.DATE, 'locked_until'), password_expires_at: T.DATE, password_changed_at: T.DATE,
        created_at: T.DATE, updated_at: T.DATE
    });
    const UserDivision = define('UserDivision', 'user_divisions', {
        user_id: T.INTEGER.UNSIGNED, division_id: T.INTEGER.UNSIGNED, joined_at: T.DATE, left_at: T.DATE
    });
    User.hasMany(UserDivision, { as: 'memberships', foreignKey: 'user_id' });
    User.belongsTo(JobRole, { as: 'jobRole', foreignKey: 'job_role_id' });
    const ReviewDelegation = define('ReviewDelegation', 'review_delegations', {
        requester_id: T.INTEGER.UNSIGNED, delegate_id: T.INTEGER.UNSIGNED,
        starts_on: T.DATEONLY, ends_on: T.DATEONLY, note: T.STRING(1000), created_at: T.DATE(3), revoked_at: T.DATE(3)
    });
    const AccountEvent = define('AccountEvent', 'account_events', {
        id: { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        user_id: T.INTEGER.UNSIGNED, flow_id: T.CHAR(36), action: T.STRING(50), outcome: T.STRING(12),
        ip_address: T.STRING(45), occurred_at: T.DATE(3)
    });
    const LoginAudit = define('LoginAudit', 'login_events', {
        id: { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        user_id: T.INTEGER.UNSIGNED, outcome: T.STRING(24), ip_address: T.STRING(45), occurred_at: T.DATE(3)
    });

    // ---------------------------------------------------------------- catalogues
    const RequestType = define('RequestType', 'request_types', { request_type: field(T.STRING(100), 'name'), description: T.TEXT });
    const ProjectType = define('ProjectType', 'project_types', { project_type: field(T.STRING(100), 'name'), description: T.TEXT });
    const TaskCategory = define('TaskCategory', 'task_types', { name: T.STRING(100) });
    const RequestDivision = define('RequestDivision', 'request_type_divisions', {
        request_id: field(T.INTEGER.UNSIGNED, 'request_type_id'), division_id: T.INTEGER.UNSIGNED
    });
    const ProjectReference = define('ProjectReference', 'request_type_project_types', {
        request_id: field(T.INTEGER.UNSIGNED, 'request_type_id'), project_id: field(T.INTEGER.UNSIGNED, 'project_type_id')
    });
    const BriefOption = define('BriefOption', 'brief_options', {
        type: field(T.STRING(30), 'option_group'), category: field(T.STRING(100), 'label'), sort_order: T.INTEGER
    });

    // ---------------------------------------------------------------- workflow
    const WorkRequest = define('WorkRequest', 'work_requests', {
        user_id: field(T.INTEGER.UNSIGNED, 'requester_id'), project_name: field(T.STRING(255), 'title'), brand: T.STRING(100),
        request_type_id: T.INTEGER.UNSIGNED, project_id: field(T.INTEGER.UNSIGNED, 'project_type_id'),
        description: T.TEXT, about_project: field(T.JSON, 'brief'), priority: T.STRING(10), status: T.STRING(20),
        remarks: T.TEXT, requested_at: T.DATE, requested_delivery_date: T.DATEONLY, completed_at: T.DATE,
        notification_alert: field(T.TINYINT, 'needs_attention'), is_deleted: T.TINYINT, created_at: T.DATE, updated_at: T.DATE
    });
    WorkRequest.belongsTo(User, { as: 'requester', foreignKey: 'user_id' });
    const RequestManager = define('RequestManager', 'work_request_managers', {
        work_request_id: T.INTEGER.UNSIGNED, manager_id: T.INTEGER.UNSIGNED, assigned_by: T.INTEGER.UNSIGNED,
        assigned_at: T.DATE, ended_at: T.DATE, end_reason: T.STRING(255)
    });
    const Task = define('Task', 'tasks', {
        project_id: field(T.INTEGER.UNSIGNED, 'work_request_id'), task_category_id: field(T.INTEGER.UNSIGNED, 'task_type_id'),
        request_type_id: T.INTEGER.UNSIGNED, created_by: T.INTEGER.UNSIGNED, name: field(T.STRING(255), 'title'),
        description: T.TEXT, status: T.STRING(20), review_stage: T.STRING(20), current_version: T.STRING(10),
        deadline: T.DATEONLY, start_date: T.DATEONLY, end_date: T.DATEONLY, shared_with_pmt_at: T.DATE, completed_at: T.DATE,
        archived: field(T.TINYINT, 'is_deleted'), created_at: T.DATE, updated_at: T.DATE
    });
    Task.belongsTo(TaskCategory, { as: 'category', foreignKey: 'task_category_id' });
    const TaskAssignment = define('TaskAssignment', 'task_assignments', {
        task_id: T.INTEGER.UNSIGNED, assignee_id: T.INTEGER.UNSIGNED, assigned_by: T.INTEGER.UNSIGNED,
        assigned_at: T.DATE, accepted_at: T.DATE, ended_at: T.DATE
    });
    const ChangeRequest = define('ChangeRequest', 'change_requests', {
        work_request_id: T.INTEGER.UNSIGNED, task_id: T.INTEGER.UNSIGNED, parent_change_id: field(T.INTEGER.UNSIGNED, 'parent_id'),
        requester_id: field(T.INTEGER.UNSIGNED, 'raised_by'), raised_by_role: T.STRING(10), version: T.STRING(10),
        description: T.TEXT, status: T.STRING(20), review_stage: T.STRING(20), deadline: T.DATEONLY,
        shared_with_pmt_at: T.DATE, completed_at: T.DATE, archived: field(T.TINYINT, 'is_deleted'),
        created_at: T.DATE, updated_at: T.DATE
    });
    ChangeRequest.belongsTo(User, { as: 'requester', foreignKey: 'requester_id' });
    const Submission = define('Submission', 'submissions', {
        work_request_id: T.INTEGER.UNSIGNED, task_id: T.INTEGER.UNSIGNED, change_request_id: T.INTEGER.UNSIGNED,
        version: T.STRING(10), attempt: T.SMALLINT.UNSIGNED, submitted_by: T.INTEGER.UNSIGNED, submitted_at: T.DATE,
        notes: T.TEXT, metrics: T.JSON, outcome: T.STRING(20), is_reconstructed: T.TINYINT
    });
    const Review = define('Review', 'reviews', {
        work_request_id: T.INTEGER.UNSIGNED, task_id: T.INTEGER.UNSIGNED, change_request_id: T.INTEGER.UNSIGNED,
        submission_id: T.INTEGER.UNSIGNED, stage: T.STRING(10), reviewer_id: T.INTEGER.UNSIGNED, decision: T.STRING(20),
        comment: T.TEXT, created_change_request_id: T.INTEGER.UNSIGNED, reviewed_at: T.DATE
    });
    const Attachment = define('Attachment', 'attachments', {
        work_request_id: T.INTEGER.UNSIGNED, task_id: T.INTEGER.UNSIGNED, change_request_id: T.INTEGER.UNSIGNED,
        submission_id: T.INTEGER.UNSIGNED, context: T.STRING(20), kind: T.STRING(10), file_name: T.STRING(255),
        storage_path: T.STRING(500), mime_type: T.STRING(255), size_bytes: T.INTEGER.UNSIGNED, url: T.STRING(1000),
        version: T.STRING(10), uploaded_by: T.INTEGER.UNSIGNED, uploader_role: T.STRING(10), upload_status: T.STRING(10),
        uploaded_at: T.DATE, legacy_source: T.STRING(40)
    });
    // Append-only history (database triggers reject UPDATE/DELETE).
    const ActivityLog = define('ActivityLog', 'activity_logs', {
        id: { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        work_request_id: T.INTEGER.UNSIGNED, task_id: T.INTEGER.UNSIGNED, change_request_id: T.INTEGER.UNSIGNED,
        submission_id: T.INTEGER.UNSIGNED, entity: T.STRING(20), action: T.STRING(100), actor_id: T.INTEGER.UNSIGNED,
        actor_role: T.STRING(10), actor_name: T.STRING(255), from_status: T.STRING(40), to_status: T.STRING(40),
        from_review_stage: T.STRING(40), to_review_stage: T.STRING(40), related_user_id: T.INTEGER.UNSIGNED,
        comment: T.TEXT, details: T.JSON, created_at: T.DATE(3)
    });

    // ---------------------------------------------------------------- other modules
    const Activity = define('Activity', 'division_activities', {
        division_id: T.INTEGER.UNSIGNED, created_by: T.INTEGER.UNSIGNED, name: T.STRING(255), audience: T.STRING(5),
        starts_on: T.DATEONLY, ends_on: T.DATEONLY, activity_url: T.STRING(500), data_url: T.STRING(500),
        description: T.TEXT, remarks: T.TEXT, active: T.TINYINT
    });

    return { Department, Division, JobRole, Designation, Location, DesignationDepartment, DesignationJobRole, User, UserDivision, LoginAudit, AccountEvent, ReviewDelegation,
        RequestType, ProjectType, TaskCategory, RequestDivision, ProjectReference, BriefOption,
        WorkRequest, RequestManager, Task, TaskAssignment, ChangeRequest, Submission, Review, Attachment, ActivityLog,
        Activity };
}

module.exports = defineModels;
