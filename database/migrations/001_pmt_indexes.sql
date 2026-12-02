-- MariaDB 11.4. Apply to a restored copy of the legacy database.
-- Index DDL commits independently. This file can be rerun after an interruption.

CREATE INDEX IF NOT EXISTS idx_dmap_users_email
    ON users (email);

CREATE INDEX IF NOT EXISTS idx_dmap_request_owner_active_id
    ON work_requests (user_id, is_deleted, id);

CREATE INDEX IF NOT EXISTS idx_dmap_request_owner_active_status_id
    ON work_requests (user_id, is_deleted, status, id);

CREATE INDEX IF NOT EXISTS idx_dmap_request_division_lookup
    ON request_division_reference (request_id, division_id);

CREATE INDEX IF NOT EXISTS idx_dmap_request_project_lookup
    ON project_request_reference (request_id, project_id);
