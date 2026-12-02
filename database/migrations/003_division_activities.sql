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
