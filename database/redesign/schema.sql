-- DMap v2 normalized workflow schema. MariaDB 11.4. Import into an empty database.
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET time_zone = '+00:00';

CREATE TABLE departments (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL,
 UNIQUE KEY uq_department_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE job_roles (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL, department_id INT,
 FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE divisions (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL, department_id INT,
 FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE users (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(100), email VARCHAR(100) NOT NULL,
 password_hash VARCHAR(255), department_id INT, job_role_id INT,
 email_verified TINYINT NOT NULL DEFAULT 0, account_status VARCHAR(30) NOT NULL DEFAULT 'pending',
 locked_until DATETIME, password_expires_at DATETIME,
 KEY idx_user_email (email), FOREIGN KEY (department_id) REFERENCES departments(id),
 FOREIGN KEY (job_role_id) REFERENCES job_roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE user_division_memberships (
 id INT PRIMARY KEY AUTO_INCREMENT, user_id INT NOT NULL, division_id INT NOT NULL,
 UNIQUE KEY uq_membership (user_id,division_id), KEY idx_division_members (division_id,user_id),
 FOREIGN KEY (user_id) REFERENCES users(id), FOREIGN KEY (division_id) REFERENCES divisions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE request_categories (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL, description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE project_categories (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE task_categories (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE change_categories (
 id INT PRIMARY KEY AUTO_INCREMENT, name VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE category_divisions (
 id INT PRIMARY KEY AUTO_INCREMENT, request_category_id INT NOT NULL, division_id INT NOT NULL,
 UNIQUE KEY uq_category_division (request_category_id,division_id),
 FOREIGN KEY (request_category_id) REFERENCES request_categories(id),
 FOREIGN KEY (division_id) REFERENCES divisions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE category_projects (
 id INT PRIMARY KEY AUTO_INCREMENT, request_category_id INT NOT NULL, project_category_id INT NOT NULL,
 UNIQUE KEY uq_category_project (request_category_id,project_category_id),
 FOREIGN KEY (request_category_id) REFERENCES request_categories(id),
 FOREIGN KEY (project_category_id) REFERENCES project_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE brief_options (
 id INT PRIMARY KEY AUTO_INCREMENT, option_group VARCHAR(50) NOT NULL, label VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE projects (
 id INT PRIMARY KEY AUTO_INCREMENT, requester_id INT NOT NULL, name VARCHAR(255) NOT NULL,
 brand VARCHAR(100), request_category_id INT NOT NULL, project_category_id INT, description TEXT NOT NULL,
 brief JSON, priority VARCHAR(20) DEFAULT 'medium', status VARCHAR(30) DEFAULT 'pending', remarks TEXT,
 requested_at DATETIME, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 notification_pending TINYINT NOT NULL DEFAULT 0, archived TINYINT NOT NULL DEFAULT 0,
 KEY idx_project_owner (requester_id,archived,id), KEY idx_project_owner_status (requester_id,archived,status,id),
 FOREIGN KEY (requester_id) REFERENCES users(id), FOREIGN KEY (request_category_id) REFERENCES request_categories(id),
 FOREIGN KEY (request_category_id,project_category_id) REFERENCES category_projects(request_category_id,project_category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE project_managers (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT NOT NULL, manager_id INT NOT NULL,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, ended_at DATETIME,
 KEY idx_project_current_manager (project_id,ended_at,manager_id), KEY idx_manager_projects (manager_id,ended_at,project_id),
 FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (manager_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE tasks (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT NOT NULL, task_category_id INT NOT NULL, name VARCHAR(255) NOT NULL,
 description TEXT, status VARCHAR(30), review_stage VARCHAR(30), deadline DATE, archived TINYINT NOT NULL DEFAULT 0,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_task_project (project_id,id), KEY idx_project_tasks (project_id,archived,status,id),
 FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (task_category_id) REFERENCES task_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE change_requests (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, parent_change_id INT, requester_id INT NOT NULL,
 description TEXT, status VARCHAR(30), review_stage VARCHAR(30), deadline DATE, archived TINYINT NOT NULL DEFAULT 0,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 UNIQUE KEY uq_change_task (task_id,id), KEY idx_task_changes (task_id,archived,status,id),
 FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (requester_id) REFERENCES users(id),
 FOREIGN KEY (task_id,parent_change_id) REFERENCES change_requests(task_id,id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE change_request_categories (
 id INT PRIMARY KEY AUTO_INCREMENT, change_request_id INT NOT NULL, category_id INT NOT NULL,
 UNIQUE KEY uq_change_category (change_request_id,category_id),
 FOREIGN KEY (change_request_id) REFERENCES change_requests(id), FOREIGN KEY (category_id) REFERENCES change_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE task_assignments (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, assignee_id INT NOT NULL, assigned_at DATETIME,
 KEY idx_task_assignee (task_id,assignee_id), KEY idx_assignee_task (assignee_id,task_id),
 FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (assignee_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE change_assignments (
 id INT PRIMARY KEY AUTO_INCREMENT, change_request_id INT NOT NULL, assignee_id INT NOT NULL, assigned_at DATETIME,
 KEY idx_change_assignee (change_request_id,assignee_id), KEY idx_assignee_change (assignee_id,change_request_id),
 FOREIGN KEY (change_request_id) REFERENCES change_requests(id), FOREIGN KEY (assignee_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE work_files (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT, task_assignment_id INT, change_assignment_id INT, legacy_id INT,
 file_name VARCHAR(255) NOT NULL, storage_key VARCHAR(500) NOT NULL, mime_type VARCHAR(255), size_bytes INT,
 status VARCHAR(20), legacy_metadata JSON, uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (task_assignment_id) REFERENCES task_assignments(id),
 FOREIGN KEY (change_assignment_id) REFERENCES change_assignments(id),
 CHECK ((project_id IS NOT NULL) + (task_assignment_id IS NOT NULL) + (change_assignment_id IS NOT NULL) = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE workflow_events (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT NOT NULL, task_id INT, change_request_id INT, legacy_id INT,
 action VARCHAR(100) NOT NULL, actor_id INT, actor_type VARCHAR(50), actor_name VARCHAR(255),
 previous_status VARCHAR(50), new_status VARCHAR(50), previous_data JSON, next_data JSON, comments TEXT,
 related_manager_id INT, related_user_id INT, related_user_name VARCHAR(255),
 related_task_id INT, related_change_id INT, assigned_user_id INT, legacy_metadata JSON,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 KEY idx_project_events (project_id,task_id,id), KEY idx_task_events (task_id,id), KEY idx_change_events (change_request_id,id),
 FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (project_id,task_id) REFERENCES tasks(project_id,id),
 FOREIGN KEY (task_id,change_request_id) REFERENCES change_requests(task_id,id),
 FOREIGN KEY (actor_id) REFERENCES users(id), FOREIGN KEY (related_manager_id) REFERENCES users(id),
 FOREIGN KEY (related_user_id) REFERENCES users(id), FOREIGN KEY (assigned_user_id) REFERENCES users(id),
 FOREIGN KEY (related_task_id) REFERENCES tasks(id), FOREIGN KEY (related_change_id) REFERENCES change_requests(id),
 CHECK (change_request_id IS NULL OR task_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE task_review_events (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, reviewer_id INT NOT NULL, stage VARCHAR(30) NOT NULL,
 decision VARCHAR(30) NOT NULL, reason TEXT, previous_stage VARCHAR(50), new_stage VARCHAR(50), reviewed_at DATETIME,
 KEY idx_task_review (task_id,id), FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (reviewer_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE task_managers (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, manager_id INT NOT NULL, assigned_by INT NOT NULL,
 starts_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, ends_at DATETIME,
 KEY idx_task_manager_scope (task_id,ends_at,manager_id), KEY idx_manager_task_scope (manager_id,ends_at,task_id),
 FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (manager_id) REFERENCES users(id),
 FOREIGN KEY (assigned_by) REFERENCES users(id), CHECK (ends_at IS NULL OR ends_at >= starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE manager_delegations (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT NOT NULL, task_id INT, grantor_id INT NOT NULL, delegate_id INT NOT NULL,
 starts_at DATETIME NOT NULL, ends_at DATETIME NOT NULL, revoked_at DATETIME, revoked_by INT, reason TEXT,
 KEY idx_delegate_scope (delegate_id,project_id,task_id,revoked_at,ends_at),
 FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (project_id,task_id) REFERENCES tasks(project_id,id),
 FOREIGN KEY (grantor_id) REFERENCES users(id), FOREIGN KEY (delegate_id) REFERENCES users(id),
 FOREIGN KEY (revoked_by) REFERENCES users(id), CHECK (ends_at > starts_at AND grantor_id <> delegate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE submissions (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, change_request_id INT,
 scope_change_id INT AS (IFNULL(change_request_id,0)) STORED,
 version_no INT UNSIGNED NOT NULL, submitted_by INT NOT NULL, submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, notes TEXT,
 UNIQUE KEY uq_submission_version (task_id,scope_change_id,version_no), FOREIGN KEY (task_id) REFERENCES tasks(id),
 FOREIGN KEY (task_id,change_request_id) REFERENCES change_requests(task_id,id),
 FOREIGN KEY (submitted_by) REFERENCES users(id), CHECK (version_no > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE submission_files (
 id INT PRIMARY KEY AUTO_INCREMENT, submission_id INT NOT NULL, file_name VARCHAR(255) NOT NULL,
 storage_key VARCHAR(500) NOT NULL, mime_type VARCHAR(255), size_bytes INT,
 FOREIGN KEY (submission_id) REFERENCES submissions(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE submission_reviews (
 id INT PRIMARY KEY AUTO_INCREMENT, submission_id INT NOT NULL, reviewer_id INT NOT NULL,
 stage ENUM('manager','pmt') NOT NULL, decision ENUM('approved','rejected','change_requested') NOT NULL,
 reason TEXT, reviewed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_submission_reviews (submission_id,id),
 FOREIGN KEY (submission_id) REFERENCES submissions(id), FOREIGN KEY (reviewer_id) REFERENCES users(id),
 CHECK (decision <> 'rejected' OR COALESCE(CHAR_LENGTH(TRIM(reason)),0) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE migration_exceptions (
 id INT PRIMARY KEY AUTO_INCREMENT, source_table VARCHAR(100) NOT NULL, source_id INT NOT NULL, reason VARCHAR(255) NOT NULL,
 KEY idx_migration_source (source_table,source_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE task_dependencies (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, depends_on_task_id INT NOT NULL, created_at DATETIME,
 UNIQUE KEY uq_task_dependency (task_id,depends_on_task_id),
 FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (depends_on_task_id) REFERENCES tasks(id),
 CHECK (task_id <> depends_on_task_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE task_feedback (
 id INT PRIMARY KEY AUTO_INCREMENT, task_id INT NOT NULL, author_id INT NOT NULL,
 functionality TINYINT NOT NULL, timeliness TINYINT NOT NULL, communication TINYINT NOT NULL, recommendation TINYINT NOT NULL,
 comments TEXT, question TEXT, functionality_comment TEXT, timeliness_comment TEXT, communication_comment TEXT,
 archived TINYINT NOT NULL DEFAULT 0, created_at DATETIME, updated_at DATETIME,
 KEY idx_task_feedback (task_id,archived,id), FOREIGN KEY (task_id) REFERENCES tasks(id), FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE project_deferrals (
 id INT PRIMARY KEY AUTO_INCREMENT, project_id INT NOT NULL, manager_id INT NOT NULL, reason VARCHAR(100) NOT NULL, message TEXT,
 old_request_category_id INT, new_request_category_id INT, old_project_category_id INT, new_project_category_id INT,
 deferred_at DATETIME NOT NULL, resubmitted_at DATETIME, resubmitted_by INT, resubmission_count INT NOT NULL DEFAULT 0,
 created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL,
 KEY idx_project_deferrals (project_id,id), FOREIGN KEY (project_id) REFERENCES projects(id), FOREIGN KEY (manager_id) REFERENCES users(id),
 FOREIGN KEY (old_request_category_id) REFERENCES request_categories(id), FOREIGN KEY (new_request_category_id) REFERENCES request_categories(id),
 FOREIGN KEY (old_project_category_id) REFERENCES project_categories(id), FOREIGN KEY (new_project_category_id) REFERENCES project_categories(id),
 FOREIGN KEY (resubmitted_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE legacy_task_details (
 task_id INT PRIMARY KEY, details JSON NOT NULL,
 FOREIGN KEY (task_id) REFERENCES tasks(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE legacy_change_details (
 change_request_id INT PRIMARY KEY, details JSON NOT NULL,
 FOREIGN KEY (change_request_id) REFERENCES change_requests(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Apply to an existing DMap v2 database before deploying the audit change.
CREATE TABLE IF NOT EXISTS login_audit_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id INT NULL,
    outcome ENUM('success', 'invalid_credentials', 'account_denied') NOT NULL,
    ip_address VARCHAR(45) NULL,
    occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_login_audit_user_time (user_id, occurred_at, id),
    KEY idx_login_audit_time (occurred_at, id),
    CONSTRAINT fk_login_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS division_activities (
 id INT PRIMARY KEY AUTO_INCREMENT,
 division_id INT NOT NULL,
 created_by INT,
 name VARCHAR(255) NOT NULL,
 audience VARCHAR(12) NOT NULL,
 starts_on DATE,
 ends_on DATE,
 activity_url VARCHAR(500),
 data_url VARCHAR(500),
 description TEXT,
 remarks TEXT,
 active TINYINT NOT NULL DEFAULT 1,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 KEY idx_division_activity (division_id, active, id),
 FOREIGN KEY (division_id) REFERENCES divisions(id),
 FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
