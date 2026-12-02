# DMap 3 database

The database is a new design. Only legacy **data** is migrated into it. Its files are:

| File | Purpose |
|---|---|
| [database/schema.sql](../database/schema.sql) | All 47 tables, keys, foreign keys and checks |
| [database/schema_rules.sql](../database/schema_rules.sql) | Access view, timeline view and integrity triggers. Applied after data load |
| [database/checks.sql](../database/checks.sql) | Post-import counts and integrity checks (problem rows must be 0) |
| [scripts/build-database.py](../scripts/build-database.py) | Builds `database/import/dmap_full_import.sql` (schema + data + rules) from the legacy dump |
| [scripts/import-database.js](../scripts/import-database.js) | Imports that file into an **empty** database, using the `.env` connection |

## Design rules

- Every table has a primary key, and every reference is a foreign key. No link is left implicit.
- Child rows carry the IDs needed to prove they belong together, enforced by composite foreign keys:
  - A change request references `(task_id, work_request_id)` on `tasks`, so a change can never point at a task of another request.
  - Submissions, reviews, attachments and log rows reference `(task_id, work_request_id)`, `(change_request_id, task_id)` and `(submission_id, task_id)` in the same way.
  - A change's `parent_id` must be a change on the same task.
- History is never overwritten:
  - `activity_logs` is append-only (triggers reject UPDATE and DELETE).
  - Manager links (`work_request_managers.ended_at`), division membership (`user_divisions.left_at`) and assignments (`ended_at`) are closed instead of deleted.
- Snake_case plural table names, with `created_at` / `updated_at` on every table.

## Workflow tables

```mermaid
erDiagram
    users ||--o{ work_requests : raises
    request_types ||--o{ work_requests : "type of work"
    request_types ||--o{ request_type_divisions : "routed to"
    work_requests ||--o{ work_request_managers : "managed by (history)"
    work_requests ||--o{ tasks : "new work"
    tasks ||--o{ task_assignments : "done by"
    tasks ||--o{ task_delegations : "handed to another division"
    tasks ||--o{ change_requests : "rework V2, V3..."
    change_requests o|--o{ change_requests : parent
    change_requests ||--o{ change_request_assignments : "done by"
    tasks ||--o{ submissions : "artist submits"
    change_requests o|--o{ submissions : "for change"
    submissions ||--o{ reviews : "manager / PMT decision"
    reviews o|--o| change_requests : "creates"
    work_requests ||--o{ attachments : "files & links"
    submissions o|--o{ attachments : "artist output"
    work_requests ||--o{ activity_logs : "every event"
```

| Table | What it holds |
|---|---|
| `work_requests` | A PMT request: requester, request and project type, title, brand, description, brief JSON, priority, status, `completed_at` |
| `work_request_managers` | Managers routed to a request. Replacing one closes the row (`ended_at`) and adds a new one |
| `tasks` | New work. `request_type_id` is the vertical doing it. Has status plus review stage (`manager_review → pm_review → final_approved / change_requested`) |
| `task_assignments` | Who does a task, who assigned it, when it was accepted. A trigger allows only same-division assignment |
| `task_delegations` | Manager-to-manager hand-off of a task to another division |
| `change_requests` | Rework on a task (was `issue_assignments`). Version V2, V3…, `parent_id`, raised by PMT or manager, own status cycle `m_pending → m_accepted → u_pending → u_accepted → in_progress → completed` |
| `change_request_types` / `change_request_assignments` | Kinds of change, and who does it |
| `submissions` | Each artist submit: version, attempt, notes, work metrics JSON, outcome |
| `reviews` | Each manager or PMT decision on a submission, with comment and the change request it created |
| `attachments` | Every file or link: `request_brief` (PMT on the request), `change_brief` (PMT with a change), `submission` (artist output). Kind is `file` or `link` |
| `activity_logs` | Append-only timeline for the request, tasks, changes, submissions, reviews and files |
| `manager_handovers` | Explicit transfer of a manager's work to another manager |

## Manager handover — why a new manager sees old data

`v_work_request_access` lists every `(work_request_id, user_id, access_reason)`. A manager sees a request when any of these hold:

- they are a **current** manager (`job_roles.workflow_role = 'manager'`, `user_divisions.left_at IS NULL`, `account_status = 'active'`) of a division the request type routes to (`request_type_divisions`). Making someone manager of that division immediately gives them all of its past and present work, including what the previous manager did.
- they were ever recorded on the request (`work_request_managers`).
- a handover from another manager covers it (`manager_handovers`).
- a task was delegated to or from them, or they manage an assignee's division.

The PMT side sees its own requests and those of colleagues in the same division. Artists see what is assigned to them. Admins see everything.

## Other modules

These modules were migrated as cleaned tables:

- Organisation: `departments`, `divisions`, `job_roles` (+ `workflow_role`), `designations`, `locations`, `users`, `user_divisions`, `login_events`.
- Catalogues: `request_types`, `project_types`, `task_types`, `change_types`, the routing and compatibility junctions, and `brief_options`.
- Other: `division_activities`, `leaves` (Digilabs only), `file_imports`, `rate_cards` (was `master_card`), `master_data_requests` (+ logs), `sales_users`, `doctors`, `work_reports`, `weekly_report_states`, `task_feedback`, `review_reminders`, `work_request_deferrals`.

The empty legacy `work_medium` table had no data and no use in the revamp, so it was dropped.

## Migration

See [DATA_MIGRATION.md](DATA_MIGRATION.md).
