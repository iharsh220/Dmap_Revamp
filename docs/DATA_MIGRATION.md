# Legacy data → DMap 3

## Build and import

```bash
# 1. Build one file: new schema + all migrated data + rules (≈ 140 MB, takes about 10 seconds)
python3 scripts/build-database.py alembicdigilabs_Digi_dmap_2nd_dec_2026.sql
#    -> database/import/dmap_full_import.sql   (git-ignored: contains password hashes)

# 2. Import into an EMPTY database. Connection settings come from .env; the database name is given here.
node scripts/import-database.js --database alembicdigilabs_Digi_dmap_revamp
#    (or: mariadb -h HOST -u USER -p EMPTY_DB < database/import/dmap_full_import.sql)

# 3. Verify
#    run database/checks.sql: every "problem" row must be 0
```

The importer refuses a database that already has tables, so it can never overwrite data. All data loads in one transaction with foreign-key checks **on**: if any row breaks a link, the whole import fails and nothing is committed.

## Result for the 2 Dec 2026 dump

| Table | Rows | Source |
|---|---|---|
| work_requests | 2,194 | work_requests |
| work_request_managers | 2,308 | work_request_managers |
| tasks | 2,812 | tasks |
| task_assignments | 2,812 | task_assignments (+ assigner and accepted time from task history) |
| change_requests | 1,836 | issue_assignments |
| change_request_assignments | 1,925 | issue_user_assignments |
| change_request_types | 2,360 | issue_assignment_types |
| submissions | 4,527 | "submitted" history events, plus reconstructed rows for older work without an event |
| reviews | 11,036 | task_review_history + review events in issue history |
| attachments | 8,691 | 8,053 legacy documents + 638 submitted links |
| activity_logs | 33,423 | work_request_history + task_history + issue_history |
| review_reminders | 17,114 | pm_review_reminder_history |
| users | 222 | users |

`migration_exceptions` has 43 informational rows. Nothing was lost:

- 27 legacy assignments were made outside the assigner's divisions. They are kept, because they pre-date the new rule.
- 11 duplicate task-type/change-type links were merged.
- 1 duplicate user-division membership was merged.
- 4 sales notes identify the two records that share both an email and a SAP code. Both records retain their division and original values. Sales lookup indexes allow duplicates. Staff login continues to use its own unique email constraint.

## Retry after a failed import

MariaDB DDL can leave tables behind after a data insert fails. If phpMyAdmin reports error 1062 for `uq_sales_email` or `uq_sales_sap`, use the updated generated file and run it in a newly created empty database. The current `sales_users` schema uses regular indexes on these legacy fields. Run `database/checks.sql` after completion. The current snapshot should contain two sales rows and one duplicate group per field.

## How things map

- **Submissions:** each legacy `submitted` event (task or change) becomes one submission with its time and artist. Older work with no event gets one reconstructed submission (`is_reconstructed = 1`). Its time comes from the earliest file upload, the share time or the last update.
- **Files:** a task or change document is attached to the first submission at or after its upload time (10-minute tolerance). Documents the PMT uploaded on a change become `change_brief` attachments. The legacy `link` field becomes a `link` attachment on the latest submission.
- **Reviews:** `task_review_history` becomes task reviews (`manager`, or `project_manager` → `pmt`). For changes, history events `manager_approved`, `manager_change_requested`, `pm_approved` and `child_change_request_created` become change reviews, and the last one also links the change request it created.
- **Logs:** all three history tables go into `activity_logs` with entity, actor role, from/to status and review stage. JSON snapshots go into `details`. `submitted` events are linked to their submission.
- **Roles:** `job_roles.workflow_role` is set to `admin` (1), `manager` (2 Creative Manager, 3 Creative Lead), `artist` (4), `viewer` (7 Senior Leadership), and `requester` for all others.
- **Dropped derived columns:** name snapshots in `master_card` / `work_reports`, `leaves.day/month/year/vertical`, `tasks.version` (now `current_version`), `intimate_client` (replaced by `shared_with_pmt_at`) and `latest_verification_token`.

## Production cutover

Take a fresh dump of production, rebuild with step 1, import into a new empty database, and run the checks. Plan a short write freeze while switching. Uploaded binary files are not in the dump: copy the storage folder so that `attachments.storage_path` resolves.

## Remove an unused registration test account

Install [delete_unused_user.sql](../database/admin/delete_unused_user.sql) in the DMap 3 staging database using a user with routine permissions. Invoke the procedure from a standalone SQL tab.

```sql
CALL dmap_delete_unused_user(123, 'your-test-email@alembic.co.in');
```

Supply the exact test user's ID and email. The procedure removes division memberships and the user in one transaction. If a protected link such as an attachment or project blocks the user deletion, both changes roll back. Login and account audit events survive with their user reference cleared as defined by their existing foreign keys.
