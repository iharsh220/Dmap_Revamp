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
