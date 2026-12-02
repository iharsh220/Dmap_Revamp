const { DataTypes: T } = require('sequelize');

function defineModels(db) {
    const define = (name, tableName, fields) => db.define(name, {
        id: { type: T.INTEGER, primaryKey: true, autoIncrement: true },
        ...fields
    }, { tableName, timestamps: false });

    const field = (type, name) => ({ type, field: name });
    const User = define('User', 'users', {
        name: T.STRING(100), email: T.STRING(100), password: field(T.STRING(255), 'password_hash'),
        job_role_id: T.INTEGER, department_id: T.INTEGER, email_verified_status: field(T.TINYINT, 'email_verified'),
        account_status: T.STRING, lock_until: field(T.DATE, 'locked_until'), password_expires_at: T.DATE
    });
    const Department = define('Department', 'departments', { department_name: field(T.STRING, 'name') });
    const Division = define('Division', 'divisions', { name: T.STRING });
    const JobRole = define('JobRole', 'job_roles', { name: T.STRING });
    const Activity = define('Activity', 'division_activities', {
        division_id: T.INTEGER, created_by: T.INTEGER, name: T.STRING, audience: T.STRING, starts_on: T.DATEONLY, ends_on: T.DATEONLY,
        activity_url: T.STRING, data_url: T.STRING, description: T.TEXT, remarks: T.TEXT, active: T.TINYINT
    });
    const UserDivision = define('UserDivision', 'user_division_memberships', { user_id: T.INTEGER, division_id: T.INTEGER });
    User.hasMany(UserDivision, { as: 'memberships', foreignKey: 'user_id' });

    const RequestType = define('RequestType', 'request_categories', {
        request_type: field(T.STRING, 'name'), description: T.TEXT
    });
    const RequestDivision = define('RequestDivision', 'category_divisions', {
        request_id: field(T.INTEGER, 'request_category_id'), division_id: T.INTEGER
    });
    const ProjectType = define('ProjectType', 'project_categories', { project_type: field(T.STRING, 'name') });
    const ProjectReference = define('ProjectReference', 'category_projects', {
        request_id: field(T.INTEGER, 'request_category_id'), project_id: field(T.INTEGER, 'project_category_id')
    });
    const BriefOption = define('BriefOption', 'brief_options', {
        type: field(T.STRING, 'option_group'), category: field(T.STRING, 'label')
    });

    const WorkRequest = define('WorkRequest', 'projects', {
        user_id: field(T.INTEGER, 'requester_id'), project_name: field(T.STRING(255), 'name'), brand: T.STRING(100),
        request_type_id: field(T.INTEGER, 'request_category_id'), project_id: field(T.INTEGER, 'project_category_id'),
        description: T.TEXT, about_project: field(T.TEXT, 'brief'), priority: T.STRING,
        remarks: T.TEXT, status: T.STRING, requested_at: T.DATE,
        notification_alert: field(T.INTEGER, 'notification_pending'), is_deleted: field(T.TINYINT, 'archived'),
        updated_at: T.DATE
    });
    WorkRequest.belongsTo(User, { as: 'requester', foreignKey: 'user_id' });
    const TaskCategory = define('TaskCategory', 'task_categories', { name: T.STRING });
    const Task = define('Task', 'tasks', {
        project_id: T.INTEGER, task_category_id: T.INTEGER, name: T.STRING(255), description: T.TEXT, status: T.STRING(30),
        archived: T.TINYINT, deadline: T.DATEONLY, review_stage: T.STRING(30), updated_at: T.DATE
    });
    Task.belongsTo(TaskCategory, { as: 'category', foreignKey: 'task_category_id' });
    const LegacyTaskDetail = db.define('LegacyTaskDetail', {
        task_id: { type: T.INTEGER, primaryKey: true }, details: T.JSON
    }, { tableName: 'legacy_task_details', timestamps: false });
    const ChangeRequest = define('ChangeRequest', 'change_requests', {
        task_id: T.INTEGER, parent_change_id: T.INTEGER, requester_id: T.INTEGER, description: T.TEXT, status: T.STRING(30),
        review_stage: T.STRING(30), deadline: T.DATEONLY, archived: T.TINYINT, created_at: T.DATE, updated_at: T.DATE
    });
    ChangeRequest.belongsTo(User, { as: 'requester', foreignKey: 'requester_id' });
    const LegacyChangeDetail = db.define('LegacyChangeDetail', {
        change_request_id: { type: T.INTEGER, primaryKey: true }, details: T.JSON
    }, { tableName: 'legacy_change_details', timestamps: false });
    const TaskReviewEvent = define('TaskReviewEvent', 'task_review_events', {
        task_id: T.INTEGER, reviewer_id: T.INTEGER, stage: T.STRING(30), decision: T.STRING(30), reason: T.TEXT,
        previous_stage: T.STRING(50), new_stage: T.STRING(50), reviewed_at: T.DATE
    });
    const RequestManager = define('RequestManager', 'project_managers', {
        work_request_id: field(T.INTEGER, 'project_id'), manager_id: T.INTEGER
    });
    const RequestDocument = define('RequestDocument', 'work_files', {
        work_request_id: field(T.INTEGER, 'project_id'), document_name: field(T.STRING(255), 'file_name'),
        document_path: field(T.STRING(500), 'storage_key'), document_type: field(T.STRING(255), 'mime_type'),
        document_size: field(T.INTEGER, 'size_bytes'), status: T.STRING
    });
    const RequestHistory = define('RequestHistory', 'workflow_events', {
        work_request_id: field(T.INTEGER, 'project_id'), task_id: T.INTEGER, action: T.STRING(100),
        actor_id: T.INTEGER, actor_type: T.STRING(50), actor_name: T.STRING(255),
        previous_status: T.STRING(50), new_status: T.STRING(50), previous_data: T.TEXT('long'),
        next_data: T.TEXT('long'), comments: T.TEXT, related_manager_id: T.INTEGER,
        related_user_name: T.STRING(255), change_request_id: T.INTEGER, created_at: T.DATE, updated_at: T.DATE
    });

    const LoginAudit = define('LoginAudit', 'login_audit_events', {
        id: { type: T.BIGINT.UNSIGNED, primaryKey: true, autoIncrement: true },
        user_id: T.INTEGER, outcome: T.STRING(24), ip_address: T.STRING(45), occurred_at: T.DATE(3)
    });

    return { LoginAudit, User, Department, Division, JobRole, Activity, UserDivision, RequestType, RequestDivision, ProjectType, ProjectReference, BriefOption,
        WorkRequest, Task, TaskCategory, LegacyTaskDetail, ChangeRequest, LegacyChangeDetail, TaskReviewEvent,
        RequestManager, RequestDocument, RequestHistory };
}

module.exports = defineModels;
