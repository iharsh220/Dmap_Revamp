-- DMap 3 post-import checks. Every "problem" query must return 0.
-- Run after importing database/import/dmap_full_import.sql.

-- 1. Row counts (compare with the generator output)
SELECT 'work_requests' t, COUNT(*) n FROM work_requests UNION ALL
SELECT 'work_request_managers', COUNT(*) FROM work_request_managers UNION ALL
SELECT 'tasks', COUNT(*) FROM tasks UNION ALL
SELECT 'task_assignments', COUNT(*) FROM task_assignments UNION ALL
SELECT 'change_requests', COUNT(*) FROM change_requests UNION ALL
SELECT 'change_request_assignments', COUNT(*) FROM change_request_assignments UNION ALL
SELECT 'submissions', COUNT(*) FROM submissions UNION ALL
SELECT 'reviews', COUNT(*) FROM reviews UNION ALL
SELECT 'attachments', COUNT(*) FROM attachments UNION ALL
SELECT 'activity_logs', COUNT(*) FROM activity_logs UNION ALL
SELECT 'users', COUNT(*) FROM users UNION ALL
SELECT 'sales_users', COUNT(*) FROM sales_users UNION ALL
SELECT 'migration_exceptions', COUNT(*) FROM migration_exceptions;

-- 2. Problems (each must be 0)
SELECT 'change on task of another request' problem, COUNT(*) n
  FROM change_requests c JOIN tasks t ON t.id = c.task_id WHERE t.work_request_id <> c.work_request_id
UNION ALL SELECT 'attachment file without path', COUNT(*) FROM attachments WHERE kind = 'file' AND storage_path IS NULL
UNION ALL SELECT 'attachment link without url', COUNT(*) FROM attachments WHERE kind = 'link' AND url IS NULL
UNION ALL SELECT 'log row with task of another request', COUNT(*)
  FROM activity_logs l JOIN tasks t ON t.id = l.task_id WHERE t.work_request_id <> l.work_request_id
UNION ALL SELECT 'request without any manager', COUNT(*)
  FROM work_requests w WHERE NOT EXISTS (SELECT 1 FROM work_request_managers m WHERE m.work_request_id = w.id);

-- 3. Migration notes (informational)
SELECT source_table, reason, COUNT(*) n FROM migration_exceptions GROUP BY source_table, reason ORDER BY n DESC;

-- 4. Access sample: who sees request X and why
-- SELECT * FROM v_work_request_access WHERE work_request_id = 2446;

-- 5. Sales identity collisions (informational, values omitted)
SELECT 'sales_email' AS identifier, COUNT(*) AS duplicate_groups
FROM (SELECT email FROM sales_users GROUP BY email HAVING COUNT(*) > 1) AS emails
UNION ALL
SELECT 'sales_sap', COUNT(*)
FROM (SELECT sap_code FROM sales_users GROUP BY sap_code HAVING COUNT(*) > 1) AS sap_codes;
