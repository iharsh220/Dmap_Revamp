# DMap database audit

Read-only discovery, 2 December 2026. The SQL export identifies MariaDB 11.4.14. All 48 tables use InnoDB and utf8mb4_unicode_ci. The dump contains 86,760 rows across 45 populated tables and 88 declared foreign keys. No views, triggers, stored procedures, functions or events were found in the export. Legacy source, admin panel and file storage were unavailable for inspection.

[Complete schema inventory](LEGACY_SCHEMA_INVENTORY.md) contains the exported column definitions, keys, indexes, constraints, auto-increment metadata and per-table counts.

## Table purposes

Purposes below are inferred from schema and naming.

| Area | Tables and purpose |
|---|---|
| Accounts | `users` accounts and authentication state, `user_divisions` division membership, `location` location catalog |
| Organization | `department` department catalog, `division` department divisions, `designation` designation catalog, `job_role` job roles, `designation_departments` designation eligibility by department, `designation_jobroles` designation/role/department mapping |
| Request catalogs | `about_project` project categorization, `project_type` project types, `request_type` request types, `project_request_reference` project-type/request-type links, `request_division_reference` request-type/division links |
| Requests | `work_requests` submitted project work, `work_request_managers` manager links, `work_request_deferrals` deferral/resubmission records, `work_request_documents` request files, `work_request_history` request activity |
| Tasks | `tasks` request work units, `task_type` task catalog, `task_project_reference` task-type/project-type links, `task_dependencies` task-to-task dependencies, `task_assignments` user links, `task_documents` assignment files, `task_history` activity, `task_review_history` reviewer decisions/stages, `feedbacks` task/user ratings and feedback |
| Changes/issues | `issue_register` issue-type catalog, `change_issue_tasktype` issue-type/task-type links, `issue_assignments` task-linked modification records, `issue_assignment_types` modification-to-type links, `issue_user_assignments` assignee links, `issue_documents` assignee files, `issue_history` modification activity |
| Reminders | `pm_review_reminder_history` reminder delivery history. Workflow rows also carry notification flags |
| Master data | `master_card` division/task-type rates, `master_card_history` import history, `master_data_requests` catalog change requests, `master_data_request_history` request history |
| Reporting and other modules | `work_reports` work reporting, `weekly_report_states` division reporting state, `work_medium` medium catalog, `leaves` leave records, `leave_history` leave import history, `activity` division activities and audience, `sales` sales organization records, `doctors` doctor directory |

## Core relationships

The diagram uses child-to-parent arrows for foreign keys. The dashed relationship is inferred from the column comment and matching IDs. The inventory lists all constraints and their deletion rules.

```mermaid
flowchart LR
    wr[work_requests] --> u[users]
    wr --> pt[project_type]
    wm[work_request_managers] --> wr
    wm --> u
    wdoc[work_request_documents] --> wr
    t[tasks] --> wr
    t --> tt[task_type]
    ta[task_assignments] --> t
    ta --> u
    td[task_documents] --> ta
    tr[task_review_history] --> t
    tr --> u
    ia[issue_assignments] --> t
    ia --> u
    ia -. parent issue .-> ia
    iua[issue_user_assignments] --> ia
    iua --> u
    idoc[issue_documents] --> iua
    iat[issue_assignment_types] --> ia
    iat --> ir[issue_register]
```

`work_requests.project_id` points to the project-type catalog. Similarly, `task_project_reference.task_id` and `change_issue_tasktype.task_id` point to the task-type catalog. Migration joins must follow these targets.

Users link to a department, designation, job role and location, plus multiple divisions through a mapping table. Request-level multi-manager assignment already exists. The export has no standalone permission catalog, task-manager junction or delegation model. Reviewer labels include `manager` and `project_manager`, and the review schema comments describe the latter as requester. Verify whether this maps to PMT across all actions. Job titles, organization membership and event labels alone cannot establish backend authorization rules.

## Observed workflow values

Counts include all exported rows. The inventory records the full enum definitions, including unused values.

| Entity or field | Observed counts |
|---|---|
| Work request status | completed 1,577, accepted 248, in_progress 191, pending 79, assigned 60, cancelled 39 |
| Task status | completed 2,673, in_progress 55, pending 44, cancelled 38, accepted 2 |
| Task review stage | final_approved 2,068, pm_review 605, not_started 130, manager_review 9 |
| Issue assignment status | completed 1,769, u_pending 24, in_progress 17, cancelled 16, m_pending 7, m_accepted 2, u_accepted 1 |
| Issue review stage | final_approved 1,419, pm_review 355, not_started 61, manager_review 1 |

All 2,812 task records use assignment type `new` and all 1,836 issue assignments use `mod`. This supports the inference that issue assignments track modifications, with source and role walkthrough needed to decide scope. Work status and review stage are separate. Preserve both until their joint transition and completion rules are confirmed.

## Data integrity and migration risks

- Compared exported single-column FK values with their target keys. Found zero unmatched non-null references and zero duplicate primary IDs. This is a static check of the snapshot.
- Found 62 repeated issue-assignee pairs with 70 excess rows, and one repeated user-division pair with one excess row. Checked request-manager, task-assignee and issue-type pairs with no repeats. Resolve the meaning of repeats before adding unique keys. Issue documents reference individual assignee rows, so collapsing links requires document reconciliation.
- The unconstrained parent link `issue_assignments.issue_id` had 881 matching populated values and 955 nulls. Parent cycle detection and same-task ancestry need semantic validation. `weekly_report_states.updated_by` had four values matching user IDs and remains an inferred link.
- `users` declares equivalent job-role foreign keys, one named `users_localtion`. Other redundant index candidates include `tasks.id` alongside the primary key. Confirm index and query behavior with representative read plans before changing indexes.
- Cascading relationships can remove child records, including task history. Some audit actor FKs use SET NULL. Preserve event attribution, historical review notes and record identifiers when designing deletion and retention.
- The dump contains 8,053 document metadata rows across requests, tasks and issues. Actual files and storage controls require separate discovery. Some history tables contain actor snapshots. Account records contain sensitive authentication fields. Keep both out of shared samples.
- Catalogs, imports, reports and peripheral modules need a scope decision and preservation plan. Empty `doctors`, `task_dependencies` and `work_medium` tables still require dependency checks.
- Runtime performance, password hashing, auth guards, attachment existence and notification delivery remain unverified with the dump alone.

## Priorities for the next phase

1. Trace a staged request through manager assignment, artist submission, rejection, PMT approval and a repeated change. Compare UI behavior to source, including role guards and history writes.
2. Validate request and task ownership, inherited access to files and history, creative-lead delegation, revocation and approval granularity. Evaluate retaining the existing request-manager mapping.
3. Propose the approved workflow and permission model, then map legacy identities, both status dimensions, issue links, files and audit events with exceptions flagged for review.
4. Plan repeatable staging reconciliation, rollback and performance tests before implementing any production migration.
