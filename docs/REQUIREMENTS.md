# DMap requirements

Source: the owner's PDF (`DMap_Revamp_Requirements_Codex.pdf`, v1.0, 2 December 2026) and the owner's instructions in chat. Production reference: https://dmap.alembicdigilabs.com, backend `../DMap_New`.

The revamp is a **new system**: a new database, new code and a new UI. Only the old **data** is carried over, through `scripts/build-database.py`.

## 1. Workflow

```
PMT raises a work request ──► Manager(s) of the routed division accept it (or defer it)
                                  │
                                  ▼
                        Manager creates TASKS (new work) and assigns
                        each one to an artist in their OWN division
                                  │
                                  ▼
                        Artist accepts ► works ► SUBMITS (files and/or links)
                                  │
                                  ▼
                 Manager reviews ── changes ──► back to the artist (resubmit)
                                  │ approve
                                  ▼
                 Shared with the PMT ── approve ──► task finished (final_approved)
                                  │ changes
                                  ▼
                 New CHANGE REQUEST (V2, V3 …) on the same task ► manager ► artist
                 ► submit ► manager review ► PMT review … repeats until approved
```

- **Task** means new work. A **change request** means rework on an existing task. Each change has a version (V2, V3, …) and links to the change before it.
- One work request has many tasks. Each task can get many change requests.
- A request is complete when every live task and change is approved. New work on a completed request reopens it, and the reopening is logged.
- Status never moves backwards except through reopening, and every move is checked against the current status.

## 2. Who can do what

- **Requesters (PMT):** any department **except Digilabs** can raise a request. PMT colleagues in the same division can see and review it.
- **Managers:** they receive requests whose request type routes to their division. A manager may assign tasks and changes **only to users of their own division**. The database enforces this with a trigger. Help from another division goes through a manager-to-manager delegation (`task_delegations`).
- **Manager replacement:** if a manager leaves and someone new is given the manager role in that division, the new manager must see **everything** the previous manager handled. Visibility comes from division membership and request routing, not from who created a row (`v_work_request_access`). An explicit transfer can also be recorded in `manager_handovers`.
- **Artists:** see the tasks and changes assigned to them.
- **Admin:** sees everything.
- **Apply Leave** is for Digilabs staff only. PMT never sees it.

## 3. History / logs

- Every step of a request, task and change request is logged: create, accept, defer, assign, accept assignment, start, submit, manager review, share, PMT review, change request, cancel, reopen, file upload and edits. Each entry records the actor, their role, the time, the status before and after, and a comment.
- All logs go into one append-only table, `activity_logs`. Logs cannot be edited or deleted (enforced by triggers). Each entry is tied to its request, and to its task and change where relevant, so one query returns the full timeline.
- Reviews (`reviews`) and submissions (`submissions`) are separate records as well, so every version, decision and comment stays available.

## 4. File sharing

- **PMT, on a new request:** files (brief, references, designs) → `attachments.context = 'request_brief'`.
- **PMT, when asking for changes:** files and/or links → `context = 'change_brief'`.
- **Artist, when submitting:** files, links, or both → `context = 'submission'`, attached to that exact submission (version and attempt).
- Every attachment is linked to its request, plus its task, change and submission. This lets downloads be authorised with the same access rules as the work.
- The database stores metadata only. Files live in private storage (`storage_path`).

## 5. Non-functional

- Fast lists: composite indexes for requester, status, deadline and review stage. No N+1 queries.
- Multi-row writes run in one transaction: nothing is ever half-saved.
- Clear validation and error messages (400 / 403 / 404 / 409), with server-side access checks on every endpoint.
- Stack: Node.js, Express, Sequelize, MariaDB, Redis, and plain HTML/CSS/JS.

## 6. Build order

1. **PMT** (in progress): sign-in, projects, request form, project detail with Output review, My Team, Activity, Profile.
2. **Manager** module: accept/defer, tasks, assignment, delegation, reviews, change requests.
3. **Artist (user)** module: accept, submit with files and links, rework.
4. Admin, reports, leave, rate cards and the remaining modules.
