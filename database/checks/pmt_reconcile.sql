-- Read-only. Save results before and after applying 001_pmt_indexes.sql.
SELECT 'users' AS entity, COUNT(*) AS row_count FROM users
UNION ALL SELECT 'work_requests', COUNT(*) FROM work_requests
UNION ALL SELECT 'work_request_managers', COUNT(*) FROM work_request_managers
UNION ALL SELECT 'work_request_history', COUNT(*) FROM work_request_history
UNION ALL SELECT 'work_request_documents', COUNT(*) FROM work_request_documents
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
UNION ALL SELECT 'issue_assignments', COUNT(*) FROM issue_assignments;

SELECT COUNT(*) AS duplicate_email_groups FROM (
    SELECT email FROM users GROUP BY email HAVING COUNT(*) > 1
) AS duplicate_emails;

SELECT COUNT(*) AS orphan_request_manager_links
FROM work_request_managers m LEFT JOIN work_requests r ON r.id = m.work_request_id
LEFT JOIN users u ON u.id = m.manager_id
WHERE r.id IS NULL OR u.id IS NULL;

SELECT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed_columns
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE() AND LEFT(INDEX_NAME, 9) = 'idx_dmap_'
GROUP BY TABLE_NAME, INDEX_NAME ORDER BY TABLE_NAME, INDEX_NAME;

-- Pick a representative requester without returning identity data.
SET @requester_id = (SELECT user_id FROM work_requests WHERE is_deleted = 0 GROUP BY user_id ORDER BY COUNT(*) DESC LIMIT 1);
EXPLAIN SELECT id, project_name, brand, status, priority
FROM work_requests WHERE user_id = @requester_id AND is_deleted = 0 ORDER BY id DESC LIMIT 15;
EXPLAIN SELECT id, project_name, brand, status, priority
FROM work_requests WHERE user_id = @requester_id AND is_deleted = 0 AND status = 'pending' ORDER BY id DESC LIMIT 15;
