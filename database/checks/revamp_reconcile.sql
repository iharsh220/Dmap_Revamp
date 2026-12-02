-- On the current snapshot expect 2194, 2308, 1712, 9277, 2812,
-- 1836, 11463 and 7909 respectively. Use latest-export totals at cutover.
SELECT 'project_requests' AS entity, COUNT(*) AS row_count FROM project_requests
UNION ALL SELECT 'project_request_managers', COUNT(*) FROM project_request_managers
UNION ALL SELECT 'project_request_files', COUNT(*) FROM project_request_files
UNION ALL SELECT 'project_request_events', COUNT(*) FROM project_request_events
UNION ALL SELECT 'tasks', COUNT(*) FROM tasks
UNION ALL SELECT 'task_change_requests', COUNT(*) FROM task_change_requests
UNION ALL SELECT 'change_request_events', COUNT(*) FROM change_request_events
UNION ALL SELECT 'task_review_history', COUNT(*) FROM task_review_history;

SELECT COUNT(*) AS orphan_project_manager_links
FROM project_request_managers m
LEFT JOIN project_requests p ON p.id = m.work_request_id
LEFT JOIN users u ON u.id = m.manager_id
WHERE p.id IS NULL OR u.id IS NULL;

SELECT COUNT(*) AS orphan_task_changes
FROM task_change_requests c LEFT JOIN tasks t ON t.id = c.task_id
WHERE c.task_id IS NOT NULL AND t.id IS NULL;

SET @requester_id = (SELECT user_id FROM project_requests WHERE is_deleted = 0
    GROUP BY user_id ORDER BY COUNT(*) DESC LIMIT 1);
EXPLAIN SELECT id, project_name, brand, status, priority FROM project_requests
WHERE user_id = @requester_id AND is_deleted = 0 ORDER BY id DESC LIMIT 15;
