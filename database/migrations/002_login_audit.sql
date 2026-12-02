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
