-- Revamp tables for explicit scopes, immutable submissions and review records.
-- Legacy event and review rows remain in their original mapped history tables.

CREATE INDEX idx_revamp_users_email ON users (email);
CREATE INDEX idx_revamp_project_owner ON project_requests (user_id, is_deleted, id);
CREATE INDEX idx_revamp_project_owner_status ON project_requests (user_id, is_deleted, status, id);
CREATE INDEX idx_revamp_request_division ON request_division_reference (request_id, division_id);
CREATE INDEX idx_revamp_project_type ON project_request_reference (request_id, project_id);
CREATE UNIQUE INDEX uq_revamp_task_project_pair ON tasks (work_request_id, id);
CREATE UNIQUE INDEX uq_revamp_change_task_pair ON task_change_requests (task_id, id);

CREATE TABLE task_manager_assignments (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    task_id INT NOT NULL,
    manager_id INT NOT NULL,
    assigned_by INT NOT NULL,
    effective_from DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    effective_until DATETIME(6) NULL,
    ended_by INT NULL,
    end_reason VARCHAR(500) NULL,
    PRIMARY KEY (id),
    KEY idx_task_management_scope (task_id, effective_until, manager_id),
    KEY idx_task_management_actor (manager_id, effective_until, task_id),
    CONSTRAINT fk_revamp_tma_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_tma_manager FOREIGN KEY (manager_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_tma_assigner FOREIGN KEY (assigned_by) REFERENCES users (id),
    CONSTRAINT fk_revamp_tma_ender FOREIGN KEY (ended_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_tma_window CHECK (effective_until IS NULL OR effective_until >= effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE management_delegations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_request_id INT NOT NULL,
    task_id INT NULL,
    grantor_id INT NOT NULL,
    delegate_id INT NOT NULL,
    starts_at DATETIME(6) NOT NULL,
    ends_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    revoked_by INT NULL,
    reason VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_delegate_scope (delegate_id, project_request_id, task_id, revoked_at, ends_at),
    CONSTRAINT fk_revamp_delegation_project FOREIGN KEY (project_request_id) REFERENCES project_requests (id),
    CONSTRAINT fk_revamp_delegation_task_scope FOREIGN KEY (project_request_id, task_id) REFERENCES tasks (work_request_id, id),
    CONSTRAINT fk_revamp_delegation_grantor FOREIGN KEY (grantor_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_delegation_delegate FOREIGN KEY (delegate_id) REFERENCES users (id),
    CONSTRAINT fk_revamp_delegation_revoker FOREIGN KEY (revoked_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_delegation_window CHECK (ends_at > starts_at),
    CONSTRAINT chk_revamp_delegation_actors CHECK (grantor_id <> delegate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE work_submissions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    task_id INT NOT NULL,
    change_request_id INT NULL,
    change_scope_id INT AS (IFNULL(change_request_id, 0)) PERSISTENT,
    version_no INT UNSIGNED NOT NULL,
    submitted_by INT NOT NULL,
    notes TEXT NULL,
    submitted_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uq_revamp_submission_version (task_id, change_scope_id, version_no),
    CONSTRAINT fk_revamp_submission_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_submission_change_scope FOREIGN KEY (task_id, change_request_id) REFERENCES task_change_requests (task_id, id),
    CONSTRAINT fk_revamp_submission_author FOREIGN KEY (submitted_by) REFERENCES users (id),
    CONSTRAINT chk_revamp_submission_version CHECK (version_no > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE submission_files (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    submission_id BIGINT UNSIGNED NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(500) NOT NULL,
    mime_type VARCHAR(255) NULL,
    size_bytes BIGINT UNSIGNED NOT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_submission_files (submission_id, id),
    CONSTRAINT fk_revamp_submission_file FOREIGN KEY (submission_id) REFERENCES work_submissions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE submission_reviews (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    submission_id BIGINT UNSIGNED NOT NULL,
    reviewer_id INT NOT NULL,
    review_stage ENUM('manager', 'pmt') NOT NULL,
    decision ENUM('approved', 'rejected', 'change_requested') NOT NULL,
    reason TEXT NULL,
    reviewed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_submission_review (submission_id, id),
    CONSTRAINT fk_revamp_review_submission FOREIGN KEY (submission_id) REFERENCES work_submissions (id),
    CONSTRAINT fk_revamp_review_actor FOREIGN KEY (reviewer_id) REFERENCES users (id),
    CONSTRAINT chk_revamp_review_reason CHECK (decision <> 'rejected' OR COALESCE(CHAR_LENGTH(TRIM(reason)), 0) > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_audit_events (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    project_request_id INT NULL,
    task_id INT NULL,
    change_request_id INT NULL,
    actor_id INT NULL,
    event_type VARCHAR(100) NOT NULL,
    previous_data JSON NULL,
    next_data JSON NULL,
    reason TEXT NULL,
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    KEY idx_revamp_audit_project (project_request_id, id),
    KEY idx_revamp_audit_task (task_id, id),
    KEY idx_revamp_audit_change (change_request_id, id),
    KEY idx_revamp_audit_actor (actor_id, id),
    CONSTRAINT fk_revamp_audit_project FOREIGN KEY (project_request_id) REFERENCES project_requests (id),
    CONSTRAINT fk_revamp_audit_task FOREIGN KEY (task_id) REFERENCES tasks (id),
    CONSTRAINT fk_revamp_audit_task_scope FOREIGN KEY (project_request_id, task_id) REFERENCES tasks (work_request_id, id),
    CONSTRAINT fk_revamp_audit_change FOREIGN KEY (change_request_id) REFERENCES task_change_requests (id),
    CONSTRAINT fk_revamp_audit_change_scope FOREIGN KEY (task_id, change_request_id) REFERENCES task_change_requests (task_id, id),
    CONSTRAINT fk_revamp_audit_actor FOREIGN KEY (actor_id) REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
