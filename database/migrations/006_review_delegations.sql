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
