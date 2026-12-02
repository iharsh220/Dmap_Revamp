-- =====================================================================================
-- DMap 3 rules: access view + integrity triggers. Applied AFTER data is loaded, so legacy
-- rows that pre-date a rule are kept (they are listed in migration_exceptions instead).
-- =====================================================================================

-- Who can see a work request, and why. The app filters lists/details with this view.
--   requester         : the PMT who raised it
--   requester_team    : PMT colleagues in the same division (current members)
--   division_manager  : every CURRENT manager of a division the request type routes to.
--                       A newly appointed manager therefore sees all past work of that
--                       division, including what the previous manager handled.
--   assigned_manager  : managers recorded on the request (current or past)
--   handover          : managers who received another manager's work via manager_handovers
--   delegated_manager : managers a task was delegated to (and from)
--   assignee          : artists assigned a task or change request
--   assignee_manager  : current managers who share a division with an assignee
-- Admins (job_roles.workflow_role = 'admin') see everything and are not listed here.
CREATE OR REPLACE VIEW v_work_request_access AS
SELECT wr.id AS work_request_id, wr.requester_id AS user_id, 'requester' AS access_reason
  FROM work_requests wr
UNION
SELECT wr.id, peer.user_id, 'requester_team'
  FROM work_requests wr
  JOIN user_divisions mine ON mine.user_id = wr.requester_id AND mine.left_at IS NULL
  JOIN user_divisions peer ON peer.division_id = mine.division_id AND peer.left_at IS NULL
  JOIN users pu ON pu.id = peer.user_id
  JOIN job_roles pr ON pr.id = pu.job_role_id AND pr.workflow_role = 'requester'
UNION
SELECT wr.id, ud.user_id, 'division_manager'
  FROM work_requests wr
  JOIN request_type_divisions rtd ON rtd.request_type_id = wr.request_type_id
  JOIN user_divisions ud ON ud.division_id = rtd.division_id AND ud.left_at IS NULL
  JOIN users u ON u.id = ud.user_id AND u.account_status = 'active'
  JOIN job_roles r ON r.id = u.job_role_id AND r.workflow_role = 'manager'
UNION
SELECT work_request_id, manager_id, 'assigned_manager' FROM work_request_managers
UNION
SELECT wrm.work_request_id, h.to_manager_id, 'handover'
  FROM manager_handovers h
  JOIN work_request_managers wrm ON wrm.manager_id = h.from_manager_id
   AND (h.work_request_id IS NULL OR h.work_request_id = wrm.work_request_id)
  JOIN work_requests wr ON wr.id = wrm.work_request_id
  LEFT JOIN request_type_divisions rtd ON rtd.request_type_id = wr.request_type_id AND rtd.division_id = h.scope_division_id
 WHERE h.scope_division_id IS NULL OR rtd.id IS NOT NULL
UNION
SELECT t.work_request_id, d.to_manager_id, 'delegated_manager' FROM task_delegations d JOIN tasks t ON t.id = d.task_id
UNION
SELECT t.work_request_id, d.from_manager_id, 'delegated_manager' FROM task_delegations d JOIN tasks t ON t.id = d.task_id
UNION
SELECT t.work_request_id, ta.assignee_id, 'assignee' FROM task_assignments ta JOIN tasks t ON t.id = ta.task_id
UNION
SELECT cr.work_request_id, cra.assignee_id, 'assignee' FROM change_request_assignments cra JOIN change_requests cr ON cr.id = cra.change_request_id
UNION
SELECT t.work_request_id, mgr.user_id, 'assignee_manager'
  FROM task_assignments ta
  JOIN tasks t ON t.id = ta.task_id
  JOIN user_divisions ad ON ad.user_id = ta.assignee_id AND ad.left_at IS NULL
  JOIN user_divisions mgr ON mgr.division_id = ad.division_id AND mgr.left_at IS NULL
  JOIN users mu ON mu.id = mgr.user_id AND mu.account_status = 'active'
  JOIN job_roles mr ON mr.id = mu.job_role_id AND mr.workflow_role = 'manager';

-- Full request timeline (request, tasks, changes, submissions, reviews, files), newest first.
CREATE OR REPLACE VIEW v_work_request_timeline AS
SELECT l.work_request_id, l.created_at, l.entity, l.action, l.task_id, l.change_request_id, l.submission_id,
       l.actor_id, COALESCE(u.name, l.actor_name) AS actor_name, l.actor_role,
       l.from_status, l.to_status, l.from_review_stage, l.to_review_stage, l.comment, l.details
  FROM activity_logs l LEFT JOIN users u ON u.id = l.actor_id;

DELIMITER $$

-- A manager may only assign people who belong to one of the manager's (current) divisions.
-- Admins are exempt. Cross-division help goes through task_delegations instead.
CREATE TRIGGER trg_task_assignment_division BEFORE INSERT ON task_assignments FOR EACH ROW
BEGIN
  IF NEW.assigned_by IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM users u JOIN job_roles r ON r.id = u.job_role_id
                      WHERE u.id = NEW.assigned_by AND r.workflow_role = 'admin')
     AND NOT EXISTS (SELECT 1 FROM user_divisions a JOIN user_divisions b ON b.division_id = a.division_id
                      WHERE a.user_id = NEW.assigned_by AND b.user_id = NEW.assignee_id
                        AND a.left_at IS NULL AND b.left_at IS NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Assignee is not in any division of the assigning manager';
  END IF;
END$$

CREATE TRIGGER trg_change_assignment_division BEFORE INSERT ON change_request_assignments FOR EACH ROW
BEGIN
  IF NEW.assigned_by IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM users u JOIN job_roles r ON r.id = u.job_role_id
                      WHERE u.id = NEW.assigned_by AND r.workflow_role = 'admin')
     AND NOT EXISTS (SELECT 1 FROM user_divisions a JOIN user_divisions b ON b.division_id = a.division_id
                      WHERE a.user_id = NEW.assigned_by AND b.user_id = NEW.assignee_id
                        AND a.left_at IS NULL AND b.left_at IS NULL) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Assignee is not in any division of the assigning manager';
  END IF;
END$$

-- Logs are history: they can be added, never changed or removed.
CREATE TRIGGER trg_activity_logs_no_update BEFORE UPDATE ON activity_logs FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'activity_logs is append-only';
END$$

CREATE TRIGGER trg_activity_logs_no_delete BEFORE DELETE ON activity_logs FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'activity_logs is append-only';
END$$

DELIMITER ;
