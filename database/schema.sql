-- =====================================================================================
-- DMap 3 schema (MariaDB 10.6+ / 11.x). Clean redesign; legacy data is migrated into it
-- by scripts/build-database.py. Every table has a primary key, every reference is a
-- foreign key, and child rows carry the ids needed to enforce that they belong to the
-- same work request / task (composite foreign keys).
--
-- Flow:  work_request --(manager)--> task --(artist)--> submission --> review (manager, then PMT)
--        PMT asks for changes  --> change_request (V2, V3 ...) on the same task --> same cycle
--        Everything that happens is appended to activity_logs (append-only).
-- =====================================================================================
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET time_zone = '+00:00';
SET FOREIGN_KEY_CHECKS = 0;

-- ------------------------------------------------------------------ Organisation ----
CREATE TABLE departments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_departments_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE divisions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  department_id INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_divisions_department_name (department_id, name),
  CONSTRAINT fk_divisions_department FOREIGN KEY (department_id) REFERENCES departments (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE locations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type ENUM('HO','HQ','Field','Other') NOT NULL DEFAULT 'Other',
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE designations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- workflow_role drives access: admin = everything, manager = Creative Manager / Lead,
-- artist = Creative User, requester = PMT / client side, viewer = read-only leadership.
CREATE TABLE job_roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  department_id INT UNSIGNED NULL,
  name VARCHAR(100) NOT NULL,
  level VARCHAR(50) NULL,
  description TEXT NULL,
  workflow_role ENUM('admin','manager','artist','requester','viewer') NOT NULL DEFAULT 'requester',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_job_roles_workflow (workflow_role),
  CONSTRAINT fk_job_roles_department FOREIGN KEY (department_id) REFERENCES departments (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE designation_departments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  designation_id INT UNSIGNED NOT NULL,
  department_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_designation_department (designation_id, department_id),
  CONSTRAINT fk_dd_designation FOREIGN KEY (designation_id) REFERENCES designations (id),
  CONSTRAINT fk_dd_department FOREIGN KEY (department_id) REFERENCES departments (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE designation_job_roles (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  designation_id INT UNSIGNED NOT NULL,
  job_role_id INT UNSIGNED NOT NULL,
  department_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_designation_job_role (designation_id, job_role_id, department_id),
  CONSTRAINT fk_djr_designation FOREIGN KEY (designation_id) REFERENCES designations (id),
  CONSTRAINT fk_djr_job_role FOREIGN KEY (job_role_id) REFERENCES job_roles (id),
  CONSTRAINT fk_djr_department FOREIGN KEY (department_id) REFERENCES departments (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NULL,
  email VARCHAR(100) NOT NULL,
  phone VARCHAR(15) NULL,
  password_hash VARCHAR(255) NULL,
  department_id INT UNSIGNED NULL,
  job_role_id INT UNSIGNED NULL,
  designation_id INT UNSIGNED NULL,
  location_id INT UNSIGNED NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  account_status ENUM('pending','active','inactive','locked','rejected','vacant') NOT NULL DEFAULT 'pending',
  last_login_at DATETIME NULL,
  failed_login_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  password_changed_at DATETIME NULL,
  password_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (job_role_id, account_status),
  CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT fk_users_job_role FOREIGN KEY (job_role_id) REFERENCES job_roles (id),
  CONSTRAINT fk_users_designation FOREIGN KEY (designation_id) REFERENCES designations (id),
  CONSTRAINT fk_users_location FOREIGN KEY (location_id) REFERENCES locations (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Division membership with history: leaving a division sets left_at, it never deletes the row.
-- A user who joins a division as manager immediately sees all of that division's work (see
-- v_work_request_access), including everything handled by the managers before them.
CREATE TABLE user_divisions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  division_id INT UNSIGNED NOT NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  left_at DATETIME NULL,
  UNIQUE KEY uq_user_division (user_id, division_id),
  KEY idx_division_members (division_id, left_at, user_id),
  CONSTRAINT fk_ud_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_ud_division FOREIGN KEY (division_id) REFERENCES divisions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Explicit hand-over when a manager leaves or moves. scope_division_id / work_request_id NULL
-- means "everything the outgoing manager handled".
CREATE TABLE manager_handovers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  from_manager_id INT UNSIGNED NOT NULL,
  to_manager_id INT UNSIGNED NOT NULL,
  scope_division_id INT UNSIGNED NULL,
  work_request_id INT UNSIGNED NULL,
  reason VARCHAR(255) NULL,
  handed_over_by INT UNSIGNED NULL,
  effective_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_handover_to (to_manager_id),
  KEY idx_handover_from (from_manager_id),
  CONSTRAINT chk_handover_people CHECK (from_manager_id <> to_manager_id),
  CONSTRAINT fk_mh_from FOREIGN KEY (from_manager_id) REFERENCES users (id),
  CONSTRAINT fk_mh_to FOREIGN KEY (to_manager_id) REFERENCES users (id),
  CONSTRAINT fk_mh_division FOREIGN KEY (scope_division_id) REFERENCES divisions (id),
  CONSTRAINT fk_mh_work_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_mh_by FOREIGN KEY (handed_over_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE login_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  outcome ENUM('success','invalid_credentials','account_denied') NOT NULL,
  ip_address VARCHAR(45) NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_login_user_time (user_id, occurred_at),
  KEY idx_login_time (occurred_at),
  CONSTRAINT fk_login_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------------- Catalogues ----
CREATE TABLE request_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_request_types_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  quantification VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE task_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  quantification VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Was `issue_register`: the kinds of change a PMT can ask for (colour, copy, resize ...).
CREATE TABLE change_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NULL,
  quantification VARCHAR(100) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Routing: which division(s) receive a request type. Their managers get the request.
CREATE TABLE request_type_divisions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  request_type_id INT UNSIGNED NOT NULL,
  division_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_rtd (request_type_id, division_id),
  KEY idx_rtd_division (division_id, request_type_id),
  CONSTRAINT fk_rtd_request_type FOREIGN KEY (request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_rtd_division FOREIGN KEY (division_id) REFERENCES divisions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE request_type_project_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  request_type_id INT UNSIGNED NOT NULL,
  project_type_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_rtpt (request_type_id, project_type_id),
  CONSTRAINT fk_rtpt_request_type FOREIGN KEY (request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_rtpt_project_type FOREIGN KEY (project_type_id) REFERENCES project_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE project_type_task_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  project_type_id INT UNSIGNED NOT NULL,
  task_type_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_pttt (project_type_id, task_type_id),
  CONSTRAINT fk_pttt_project_type FOREIGN KEY (project_type_id) REFERENCES project_types (id),
  CONSTRAINT fk_pttt_task_type FOREIGN KEY (task_type_id) REFERENCES task_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE task_type_change_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  task_type_id INT UNSIGNED NOT NULL,
  change_type_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_ttct (task_type_id, change_type_id),
  CONSTRAINT fk_ttct_task_type FOREIGN KEY (task_type_id) REFERENCES task_types (id),
  CONSTRAINT fk_ttct_change_type FOREIGN KEY (change_type_id) REFERENCES change_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Brief choices on the request form (was `about_project`).
CREATE TABLE brief_options (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  option_group ENUM('output_devices','target_audience') NOT NULL,
  label VARCHAR(100) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_brief_option (option_group, label)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS review_delegations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requester_id INT UNSIGNED NOT NULL,
  delegate_id INT UNSIGNED NOT NULL,
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  note VARCHAR(1000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL,
  KEY idx_rd_requester (requester_id, revoked_at, ends_on),
  KEY idx_rd_delegate (delegate_id, revoked_at, ends_on, starts_on),
  CONSTRAINT fk_rd_requester FOREIGN KEY (requester_id) REFERENCES users(id),
  CONSTRAINT fk_rd_delegate FOREIGN KEY (delegate_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------- Work requests ----
CREATE TABLE work_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requester_id INT UNSIGNED NOT NULL,
  request_type_id INT UNSIGNED NOT NULL,
  project_type_id INT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  brand VARCHAR(100) NULL,
  description TEXT NOT NULL,
  brief JSON NULL COMMENT '{"output_devices":[...],"target_audience":[...]}',
  priority ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  status ENUM('draft','pending','deferred','accepted','assigned','in_progress','completed','rejected','cancelled') NOT NULL DEFAULT 'pending',
  remarks TEXT NULL,
  requested_at DATETIME NULL,
  requested_delivery_date DATE NULL,
  completed_at DATETIME NULL,
  needs_attention TINYINT(1) NOT NULL DEFAULT 0,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_wr_requester (requester_id, is_deleted, status, id),
  KEY idx_wr_type_status (request_type_id, is_deleted, status, id),
  KEY idx_wr_status (status, is_deleted, id),
  CONSTRAINT fk_wr_requester FOREIGN KEY (requester_id) REFERENCES users (id),
  CONSTRAINT fk_wr_request_type FOREIGN KEY (request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_wr_project_type FOREIGN KEY (project_type_id) REFERENCES project_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Managers responsible for a request, with history. Replacing a manager closes the old row
-- (ended_at) and opens a new one; the old row is never deleted.
CREATE TABLE work_request_managers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  manager_id INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  end_reason VARCHAR(255) NULL,
  KEY idx_wrm_request (work_request_id, ended_at),
  KEY idx_wrm_manager (manager_id, ended_at, work_request_id),
  CONSTRAINT fk_wrm_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_wrm_manager FOREIGN KEY (manager_id) REFERENCES users (id),
  CONSTRAINT fk_wrm_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE work_request_deferrals (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  manager_id INT UNSIGNED NOT NULL,
  reason ENUM('insufficient_details','incorrect_request_type') NOT NULL,
  message TEXT NULL,
  old_request_type_id INT UNSIGNED NULL,
  new_request_type_id INT UNSIGNED NULL,
  old_project_type_id INT UNSIGNED NULL,
  new_project_type_id INT UNSIGNED NULL,
  deferred_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resubmitted_at DATETIME NULL,
  resubmitted_by INT UNSIGNED NULL,
  resubmission_count INT UNSIGNED NOT NULL DEFAULT 0,
  KEY idx_deferrals_request (work_request_id, id),
  CONSTRAINT fk_def_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_def_manager FOREIGN KEY (manager_id) REFERENCES users (id),
  CONSTRAINT fk_def_resubmitted_by FOREIGN KEY (resubmitted_by) REFERENCES users (id),
  CONSTRAINT fk_def_old_rt FOREIGN KEY (old_request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_def_new_rt FOREIGN KEY (new_request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_def_old_pt FOREIGN KEY (old_project_type_id) REFERENCES project_types (id),
  CONSTRAINT fk_def_new_pt FOREIGN KEY (new_project_type_id) REFERENCES project_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------------------ Tasks ----
-- A task is NEW work on a request. request_type_id is the vertical doing the task (it can
-- differ from the request's type when work is passed to another division).
CREATE TABLE tasks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  request_type_id INT UNSIGNED NOT NULL,
  task_type_id INT UNSIGNED NOT NULL,
  created_by INT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  status ENUM('draft','pending','accepted','assigned','in_progress','completed','rejected','deferred','cancelled') NOT NULL DEFAULT 'pending',
  review_stage ENUM('not_started','manager_review','pm_review','change_requested','final_approved') NOT NULL DEFAULT 'not_started',
  current_version VARCHAR(10) NOT NULL DEFAULT 'V1',
  deadline DATE NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  notify_team TINYINT(1) NOT NULL DEFAULT 0,
  shared_with_pmt_at DATETIME NULL,
  completed_at DATETIME NULL,
  needs_attention TINYINT(1) NOT NULL DEFAULT 0,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_task_in_request (id, work_request_id),
  KEY idx_tasks_request (work_request_id, is_deleted, status, id),
  KEY idx_tasks_review (review_stage, is_deleted, work_request_id),
  KEY idx_tasks_deadline (deadline, status),
  CONSTRAINT fk_tasks_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_tasks_request_type FOREIGN KEY (request_type_id) REFERENCES request_types (id),
  CONSTRAINT fk_tasks_task_type FOREIGN KEY (task_type_id) REFERENCES task_types (id),
  CONSTRAINT fk_tasks_created_by FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Who does the task. A manager may only assign people of their own division (trigger).
CREATE TABLE task_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  task_id INT UNSIGNED NOT NULL,
  assignee_id INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at DATETIME NULL,
  ended_at DATETIME NULL,
  KEY idx_ta_task (task_id, ended_at),
  KEY idx_ta_assignee (assignee_id, ended_at, task_id),
  CONSTRAINT fk_ta_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_ta_assignee FOREIGN KEY (assignee_id) REFERENCES users (id),
  CONSTRAINT fk_ta_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Manager -> manager hand-off of one task to another division (cross-division help).
CREATE TABLE task_delegations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  task_id INT UNSIGNED NOT NULL,
  from_manager_id INT UNSIGNED NOT NULL,
  to_manager_id INT UNSIGNED NOT NULL,
  note TEXT NULL,
  delegated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at DATETIME NULL,
  ended_at DATETIME NULL,
  KEY idx_td_task (task_id),
  KEY idx_td_to (to_manager_id, ended_at),
  CONSTRAINT chk_td_people CHECK (from_manager_id <> to_manager_id),
  CONSTRAINT fk_td_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_td_from FOREIGN KEY (from_manager_id) REFERENCES users (id),
  CONSTRAINT fk_td_to FOREIGN KEY (to_manager_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE task_dependencies (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  task_id INT UNSIGNED NOT NULL,
  depends_on_task_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_task_dependency (task_id, depends_on_task_id),
  CONSTRAINT chk_task_dependency CHECK (task_id <> depends_on_task_id),
  CONSTRAINT fk_tdep_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_tdep_depends FOREIGN KEY (depends_on_task_id) REFERENCES tasks (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------- Change requests ----
-- A change request is rework on an existing task (was `issue_assignments`). Versions run
-- V2, V3 ... per task; parent_id links a change to the change it follows on from.
CREATE TABLE change_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NOT NULL,
  parent_id INT UNSIGNED NULL,
  raised_by INT UNSIGNED NOT NULL,
  raised_by_role ENUM('pmt','manager','admin','artist') NOT NULL DEFAULT 'pmt',
  version VARCHAR(10) NOT NULL DEFAULT 'V2',
  description TEXT NULL,
  status ENUM('m_pending','m_accepted','u_pending','u_accepted','in_progress','completed','rejected','on_hold','cancelled') NOT NULL DEFAULT 'm_pending'
    COMMENT 'm_pending: waiting for manager, u_pending: assigned, waiting for artist',
  review_stage ENUM('not_started','manager_review','pm_review','change_requested','final_approved') NOT NULL DEFAULT 'not_started',
  deadline DATE NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  notify_team TINYINT(1) NOT NULL DEFAULT 0,
  shared_with_pmt_at DATETIME NULL,
  completed_at DATETIME NULL,
  needs_attention TINYINT(1) NOT NULL DEFAULT 0,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_change_in_task (id, task_id),
  KEY idx_cr_task (task_id, is_deleted, status, id),
  KEY idx_cr_request (work_request_id, is_deleted, status),
  KEY idx_cr_review (review_stage, is_deleted, work_request_id),
  KEY idx_cr_parent (parent_id),
  CONSTRAINT fk_cr_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_cr_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_cr_parent_same_task FOREIGN KEY (parent_id, task_id) REFERENCES change_requests (id, task_id),
  CONSTRAINT fk_cr_raised_by FOREIGN KEY (raised_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE change_request_types (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  change_request_id INT UNSIGNED NOT NULL,
  change_type_id INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_crt (change_request_id, change_type_id),
  CONSTRAINT fk_crt_change FOREIGN KEY (change_request_id) REFERENCES change_requests (id),
  CONSTRAINT fk_crt_type FOREIGN KEY (change_type_id) REFERENCES change_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE change_request_assignments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  change_request_id INT UNSIGNED NOT NULL,
  assignee_id INT UNSIGNED NOT NULL,
  assigned_by INT UNSIGNED NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at DATETIME NULL,
  ended_at DATETIME NULL,
  KEY idx_cra_change (change_request_id, ended_at),
  KEY idx_cra_assignee (assignee_id, ended_at, change_request_id),
  CONSTRAINT fk_cra_change FOREIGN KEY (change_request_id) REFERENCES change_requests (id),
  CONSTRAINT fk_cra_assignee FOREIGN KEY (assignee_id) REFERENCES users (id),
  CONSTRAINT fk_cra_assigned_by FOREIGN KEY (assigned_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------- Submissions & reviews ----
-- Every time an artist submits work (task or change request) a submission row is written.
-- Files and links of that submission live in `attachments`. attempt counts resubmissions
-- of the same version after a manager asked for rework.
CREATE TABLE submissions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NOT NULL,
  change_request_id INT UNSIGNED NULL,
  scope_change_id INT UNSIGNED AS (IFNULL(change_request_id, 0)) STORED,
  version VARCHAR(10) NOT NULL,
  attempt SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  submitted_by INT UNSIGNED NULL,
  submitted_at DATETIME NOT NULL,
  notes TEXT NULL,
  metrics JSON NULL COMMENT 'Work counts: options, words, concepts, resizes, duration ...',
  outcome ENUM('pending_manager','pending_pmt','approved','changes_requested','superseded') NOT NULL DEFAULT 'pending_manager',
  is_reconstructed TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 = rebuilt during migration from legacy fields',
  UNIQUE KEY uq_submission (task_id, scope_change_id, version, attempt),
  UNIQUE KEY uq_submission_scope (id, task_id),
  KEY idx_sub_request (work_request_id, submitted_at),
  KEY idx_sub_change (change_request_id),
  KEY idx_sub_by (submitted_by, submitted_at),
  CONSTRAINT fk_sub_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_sub_change_task FOREIGN KEY (change_request_id, task_id) REFERENCES change_requests (id, task_id),
  CONSTRAINT fk_sub_by FOREIGN KEY (submitted_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Review decisions. Manager reviews first; on approval the work is shared with the PMT, who
-- approves (task finished) or asks for changes (creates change_requests.id in created_change_request_id).
CREATE TABLE reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NOT NULL,
  change_request_id INT UNSIGNED NULL,
  submission_id INT UNSIGNED NULL,
  stage ENUM('manager','pmt') NOT NULL,
  reviewer_id INT UNSIGNED NULL,
  decision ENUM('approved','changes_requested') NOT NULL,
  comment TEXT NULL,
  created_change_request_id INT UNSIGNED NULL,
  reviewed_at DATETIME NOT NULL,
  KEY idx_reviews_task (task_id, reviewed_at),
  KEY idx_reviews_change (change_request_id, reviewed_at),
  KEY idx_reviews_request (work_request_id, reviewed_at),
  KEY idx_reviews_reviewer (reviewer_id, reviewed_at),
  CONSTRAINT fk_rev_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_rev_change_task FOREIGN KEY (change_request_id, task_id) REFERENCES change_requests (id, task_id),
  CONSTRAINT fk_rev_submission_task FOREIGN KEY (submission_id, task_id) REFERENCES submissions (id, task_id),
  CONSTRAINT fk_rev_created_change FOREIGN KEY (created_change_request_id) REFERENCES change_requests (id),
  CONSTRAINT fk_rev_reviewer FOREIGN KEY (reviewer_id) REFERENCES users (id),
  CONSTRAINT chk_rev_change_only_on_request CHECK (created_change_request_id IS NULL OR decision = 'changes_requested')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------------- Attachments ----
-- One table for every shared file or link:
--   request_brief : PMT files on the new request            (work_request_id)
--   change_brief  : PMT files/links with a change request   (+ task_id, change_request_id)
--   submission    : artist files and/or links when submitting (+ task_id, submission_id)
CREATE TABLE attachments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NULL,
  change_request_id INT UNSIGNED NULL,
  submission_id INT UNSIGNED NULL,
  context ENUM('request_brief','change_brief','submission') NOT NULL,
  kind ENUM('file','link') NOT NULL,
  file_name VARCHAR(255) NULL,
  storage_path VARCHAR(500) NULL,
  mime_type VARCHAR(255) NULL,
  size_bytes INT UNSIGNED NULL,
  url VARCHAR(1000) NULL,
  version VARCHAR(10) NULL,
  uploaded_by INT UNSIGNED NULL,
  uploader_role ENUM('pmt','manager','artist','admin') NOT NULL,
  upload_status ENUM('uploading','uploaded','failed') NOT NULL DEFAULT 'uploaded',
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  legacy_source VARCHAR(40) NULL,
  legacy_id INT UNSIGNED NULL,
  KEY idx_att_request (work_request_id, context),
  KEY idx_att_task (task_id),
  KEY idx_att_change (change_request_id),
  KEY idx_att_submission (submission_id),
  CONSTRAINT fk_att_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_att_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_att_change_task FOREIGN KEY (change_request_id, task_id) REFERENCES change_requests (id, task_id),
  CONSTRAINT fk_att_submission_task FOREIGN KEY (submission_id, task_id) REFERENCES submissions (id, task_id),
  CONSTRAINT fk_att_uploaded_by FOREIGN KEY (uploaded_by) REFERENCES users (id),
  CONSTRAINT chk_att_kind CHECK ((kind = 'file' AND storage_path IS NOT NULL AND file_name IS NOT NULL) OR (kind = 'link' AND url IS NOT NULL)),
  CONSTRAINT chk_att_context CHECK (
    (context = 'request_brief' AND task_id IS NULL AND change_request_id IS NULL AND submission_id IS NULL) OR
    (context = 'change_brief' AND task_id IS NOT NULL AND change_request_id IS NOT NULL AND submission_id IS NULL) OR
    (context = 'submission' AND task_id IS NOT NULL AND submission_id IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------------- Activity log ----
-- Append-only history of everything: request, task, change, submission, review, file events.
-- work_request_id is always set so a request's full timeline is one indexed range scan.
CREATE TABLE activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NULL,
  change_request_id INT UNSIGNED NULL,
  submission_id INT UNSIGNED NULL,
  entity ENUM('work_request','task','change_request','submission','review','attachment','assignment') NOT NULL,
  action VARCHAR(100) NOT NULL,
  actor_id INT UNSIGNED NULL,
  actor_role ENUM('pmt','manager','artist','admin','system') NOT NULL DEFAULT 'system',
  actor_name VARCHAR(255) NULL COMMENT 'Name at the time of the action',
  from_status VARCHAR(40) NULL,
  to_status VARCHAR(40) NULL,
  from_review_stage VARCHAR(40) NULL,
  to_review_stage VARCHAR(40) NULL,
  related_user_id INT UNSIGNED NULL,
  comment TEXT NULL,
  details JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  legacy_source VARCHAR(40) NULL,
  legacy_id INT UNSIGNED NULL,
  KEY idx_log_request (work_request_id, created_at, id),
  KEY idx_log_task (task_id, created_at),
  KEY idx_log_change (change_request_id, created_at),
  KEY idx_log_actor (actor_id, created_at),
  KEY idx_log_action (action, created_at),
  CONSTRAINT fk_log_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_log_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_log_change_task FOREIGN KEY (change_request_id, task_id) REFERENCES change_requests (id, task_id),
  CONSTRAINT fk_log_submission FOREIGN KEY (submission_id) REFERENCES submissions (id),
  CONSTRAINT fk_log_actor FOREIGN KEY (actor_id) REFERENCES users (id),
  CONSTRAINT fk_log_related_user FOREIGN KEY (related_user_id) REFERENCES users (id),
  CONSTRAINT chk_log_change_has_task CHECK (change_request_id IS NULL OR task_id IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE task_feedback (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NOT NULL,
  rating_functionality TINYINT UNSIGNED NOT NULL,
  rating_timeliness TINYINT UNSIGNED NOT NULL,
  rating_communication TINYINT UNSIGNED NOT NULL,
  recommendation_score TINYINT UNSIGNED NOT NULL,
  comments TEXT NULL,
  question TEXT NULL,
  functionality_comment TEXT NULL,
  timeliness_comment TEXT NULL,
  communication_comment TEXT NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_feedback_task (task_id, is_deleted),
  CONSTRAINT fk_fb_task_request FOREIGN KEY (task_id, work_request_id) REFERENCES tasks (id, work_request_id),
  CONSTRAINT fk_fb_author FOREIGN KEY (author_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- PMT "waiting for your approval" reminder e-mails.
CREATE TABLE review_reminders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  work_request_id INT UNSIGNED NOT NULL,
  recipient_id INT UNSIGNED NOT NULL,
  task_id INT UNSIGNED NULL,
  change_request_id INT UNSIGNED NULL,
  reminder_type VARCHAR(50) NOT NULL DEFAULT 'pm_review_pending',
  items_count INT UNSIGNED NOT NULL DEFAULT 0,
  items JSON NULL,
  email_status VARCHAR(50) NOT NULL DEFAULT 'sent',
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_reminder_request (work_request_id, sent_at),
  KEY idx_reminder_recipient (recipient_id, sent_at),
  CONSTRAINT fk_rem_request FOREIGN KEY (work_request_id) REFERENCES work_requests (id),
  CONSTRAINT fk_rem_recipient FOREIGN KEY (recipient_id) REFERENCES users (id),
  CONSTRAINT fk_rem_task FOREIGN KEY (task_id) REFERENCES tasks (id),
  CONSTRAINT fk_rem_change FOREIGN KEY (change_request_id) REFERENCES change_requests (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -------------------------------------------------------------- Other modules ----
CREATE TABLE division_activities (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  division_id INT UNSIGNED NOT NULL,
  created_by INT UNSIGNED NULL,
  name VARCHAR(255) NOT NULL,
  audience ENUM('MR','AM','RM','ZM','NSM','HO','ALL') NOT NULL,
  starts_on DATE NULL,
  ends_on DATE NULL,
  activity_url VARCHAR(500) NULL,
  data_url VARCHAR(500) NULL,
  description TEXT NULL,
  remarks TEXT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_activity_division (division_id, active, id),
  CONSTRAINT fk_act_division FOREIGN KEY (division_id) REFERENCES divisions (id),
  CONSTRAINT fk_act_created_by FOREIGN KEY (created_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Leave tracking is for Digilabs staff only (never shown to PMT).
CREATE TABLE leaves (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  day_type ENUM('Full day','Half day','Short Hours','WFH') NOT NULL DEFAULT 'Full day',
  leave_type ENUM('Unplanned','Planned') NOT NULL DEFAULT 'Unplanned',
  informed ENUM('Inform','Not Inform') NOT NULL DEFAULT 'Inform',
  leave_reason ENUM('Emergency','Medical','Family Emergency','Feeling not well','Go Early','Personal','Hospitalized','WFH','Short Leave','Optional','Sick Leave','Going Early','Reached late','FWFH','RWFH') NULL,
  days_count DECIMAL(4,1) NOT NULL DEFAULT 1.0,
  reason TEXT NULL,
  remark TEXT NULL,
  checker_remark TEXT NULL,
  is_deleted TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_leaves_user_dates (user_id, from_date, to_date),
  KEY idx_leaves_dates (from_date, to_date),
  CONSTRAINT chk_leave_dates CHECK (to_date >= from_date),
  CONSTRAINT fk_leaves_user FOREIGN KEY (user_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE file_imports (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  module ENUM('leaves','rate_cards') NOT NULL,
  source_file VARCHAR(255) NOT NULL,
  file_size INT UNSIGNED NULL,
  file_type VARCHAR(20) NULL,
  job_id VARCHAR(100) NULL,
  status ENUM('success','failed','partial') NOT NULL DEFAULT 'success',
  rows_processed INT UNSIGNED NULL,
  imported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_imports_module (module, imported_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Billing rates per division and task type (was `master_card`).
CREATE TABLE rate_cards (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  division_id INT UNSIGNED NOT NULL,
  task_type_id INT UNSIGNED NOT NULL,
  financial_year VARCHAR(9) NOT NULL,
  unit_basis VARCHAR(255) NOT NULL DEFAULT '',
  new_work_rate DECIMAL(10,2) NOT NULL DEFAULT 0,
  change_rate DECIMAL(10,2) NOT NULL DEFAULT 0,
  concept_charge DECIMAL(10,2) NOT NULL DEFAULT 0,
  ai_charge DECIMAL(10,2) NOT NULL DEFAULT 0,
  resize_page_rate DECIMAL(10,2) NOT NULL DEFAULT 0,
  last_moment_charge DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_rate_card (division_id, task_type_id, financial_year),
  CONSTRAINT fk_rc_division FOREIGN KEY (division_id) REFERENCES divisions (id),
  CONSTRAINT fk_rc_task_type FOREIGN KEY (task_type_id) REFERENCES task_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE master_data_requests (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  requested_by INT UNSIGNED NOT NULL,
  entity VARCHAR(40) NOT NULL,
  action ENUM('add','change','remove','other') NOT NULL DEFAULT 'other',
  target_id INT UNSIGNED NULL,
  target_label VARCHAR(255) NULL,
  title VARCHAR(200) NOT NULL,
  details TEXT NULL,
  status ENUM('pending','in_progress','done','rejected') NOT NULL DEFAULT 'pending',
  admin_remark TEXT NULL,
  resolved_by INT UNSIGNED NULL,
  resolved_at DATETIME NULL,
  email_status VARCHAR(20) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_mdr_status (status, created_at),
  CONSTRAINT fk_mdr_requested_by FOREIGN KEY (requested_by) REFERENCES users (id),
  CONSTRAINT fk_mdr_resolved_by FOREIGN KEY (resolved_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE master_data_request_logs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  action VARCHAR(30) NOT NULL,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(255) NULL,
  from_status VARCHAR(20) NULL,
  to_status VARCHAR(20) NULL,
  remark TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_mdrl_request (request_id, created_at),
  CONSTRAINT fk_mdrl_request FOREIGN KEY (request_id) REFERENCES master_data_requests (id),
  CONSTRAINT fk_mdrl_actor FOREIGN KEY (actor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Field sales directory. Legacy email and SAP codes can occur in multiple records.
CREATE TABLE sales_users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  division_id INT UNSIGNED NULL,
  emp_code INT UNSIGNED NOT NULL,
  name VARCHAR(100) NOT NULL,
  level VARCHAR(50) NULL,
  hq VARCHAR(100) NULL,
  region VARCHAR(100) NULL,
  zone VARCHAR(100) NULL,
  sap_code INT UNSIGNED NOT NULL,
  am_sap_code INT UNSIGNED NULL,
  rm_sap_code INT UNSIGNED NULL,
  zm_sap_code INT UNSIGNED NULL,
  mobile VARCHAR(15) NULL,
  email VARCHAR(100) NOT NULL,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  password_hash VARCHAR(255) NULL,
  account_status ENUM('pending','active','inactive','locked','rejected','vacant') NOT NULL DEFAULT 'pending',
  last_login_at DATETIME NULL,
  failed_login_attempts INT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME NULL,
  password_changed_at DATETIME NULL,
  password_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sales_email (email),
  KEY idx_sales_sap (sap_code),
  KEY idx_sales_division (division_id),
  CONSTRAINT fk_sales_division FOREIGN KEY (division_id) REFERENCES divisions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE doctors (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  division_id INT UNSIGNED NOT NULL,
  name VARCHAR(255) NOT NULL,
  pcode VARCHAR(255) NULL,
  sap_code VARCHAR(100) NULL,
  speciality VARCHAR(255) NULL,
  prescriber_status VARCHAR(50) NULL,
  KEY idx_doctors_division (division_id),
  CONSTRAINT fk_doctors_division FOREIGN KEY (division_id) REFERENCES divisions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE work_reports (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  division_id INT UNSIGNED NOT NULL,
  task_type_id INT UNSIGNED NOT NULL,
  work_name TEXT NOT NULL,
  work_type VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  work_count INT UNSIGNED NOT NULL DEFAULT 0,
  status ENUM('Completed','Upcoming','Ongoing') NOT NULL,
  remark TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_work_reports_user (user_id, start_date),
  KEY idx_work_reports_division (division_id, start_date),
  CONSTRAINT fk_wrep_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_wrep_division FOREIGN KEY (division_id) REFERENCES divisions (id),
  CONSTRAINT fk_wrep_task_type FOREIGN KEY (task_type_id) REFERENCES task_types (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE weekly_report_states (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  division_id INT UNSIGNED NOT NULL,
  state JSON NOT NULL,
  updated_by INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_weekly_division (division_id),
  CONSTRAINT fk_wrs_division FOREIGN KEY (division_id) REFERENCES divisions (id),
  CONSTRAINT fk_wrs_updated_by FOREIGN KEY (updated_by) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Anything the migration could not map 1:1 is listed here (nothing is silently dropped).
CREATE TABLE migration_exceptions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  source_table VARCHAR(60) NOT NULL,
  source_id INT UNSIGNED NULL,
  reason VARCHAR(255) NOT NULL,
  KEY idx_mig_source (source_table, source_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
CREATE TABLE IF NOT EXISTS account_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  flow_id CHAR(36) NULL,
  action VARCHAR(50) NOT NULL,
  outcome ENUM('requested','success','rejected','failed','skipped') NOT NULL,
  ip_address VARCHAR(45) NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY idx_account_event_user (user_id, occurred_at),
  KEY idx_account_event_flow (flow_id, id),
  KEY idx_account_event_time (occurred_at, id),
  CONSTRAINT fk_account_event_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
