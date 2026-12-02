-- Run after importing dmap_v2_with_data.sql into an empty MariaDB database.
SELECT 'projects' AS entity, COUNT(*) AS row_count FROM projects
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
UNION ALL SELECT 'change_requests', COUNT(*) FROM change_requests
UNION ALL SELECT 'project_managers', COUNT(*) FROM project_managers
UNION ALL SELECT 'work_files', COUNT(*) FROM work_files
UNION ALL SELECT 'workflow_events', COUNT(*) FROM workflow_events
UNION ALL SELECT 'task_review_events', COUNT(*) FROM task_review_events
UNION ALL SELECT 'task_feedback', COUNT(*) FROM task_feedback
UNION ALL SELECT 'project_deferrals', COUNT(*) FROM project_deferrals;

SELECT source_table, reason, COUNT(*) AS row_count
FROM migration_exceptions GROUP BY source_table, reason;

SELECT 'unlinked_task' AS check_name, COUNT(*) AS violations
FROM tasks t LEFT JOIN projects p ON p.id = t.project_id WHERE p.id IS NULL
UNION ALL SELECT 'unlinked_change', COUNT(*)
FROM change_requests c LEFT JOIN tasks t ON t.id = c.task_id WHERE t.id IS NULL
UNION ALL SELECT 'change_parent_outside_task', COUNT(*)
FROM change_requests c LEFT JOIN change_requests parent ON parent.id = c.parent_change_id AND parent.task_id = c.task_id
WHERE c.parent_change_id IS NOT NULL AND (parent.id IS NULL OR c.parent_change_id = c.id)
UNION ALL SELECT 'unlinked_file', COUNT(*) FROM work_files f
LEFT JOIN projects p ON p.id = f.project_id
LEFT JOIN task_assignments t ON t.id = f.task_assignment_id
LEFT JOIN change_assignments c ON c.id = f.change_assignment_id
WHERE (p.id IS NOT NULL) + (t.id IS NOT NULL) + (c.id IS NOT NULL) <> 1
UNION ALL SELECT 'event_scope_mismatch', COUNT(*) FROM workflow_events e
LEFT JOIN projects p ON p.id = e.project_id
LEFT JOIN tasks t ON t.id = e.task_id AND t.project_id = e.project_id
LEFT JOIN change_requests c ON c.id = e.change_request_id AND c.task_id = e.task_id
WHERE p.id IS NULL OR (e.task_id IS NOT NULL AND t.id IS NULL)
   OR (e.change_request_id IS NOT NULL AND c.id IS NULL);

SET @requester_id = (SELECT requester_id FROM projects WHERE archived = 0 GROUP BY requester_id ORDER BY COUNT(*) DESC LIMIT 1);
EXPLAIN SELECT id, name, status FROM projects
WHERE requester_id = @requester_id AND archived = 0 ORDER BY id DESC LIMIT 15;
EXPLAIN SELECT id, name, status FROM projects
WHERE requester_id = @requester_id AND archived = 0 AND status = 'pending' ORDER BY id DESC LIMIT 15;
