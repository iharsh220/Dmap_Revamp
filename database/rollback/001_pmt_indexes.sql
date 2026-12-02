-- Only removes indexes introduced by 001_pmt_indexes.sql.
DROP INDEX IF EXISTS idx_dmap_request_project_lookup ON project_request_reference;
DROP INDEX IF EXISTS idx_dmap_request_division_lookup ON request_division_reference;
DROP INDEX IF EXISTS idx_dmap_request_owner_active_status_id ON work_requests;
DROP INDEX IF EXISTS idx_dmap_request_owner_active_id ON work_requests;
DROP INDEX IF EXISTS idx_dmap_users_email ON users;
