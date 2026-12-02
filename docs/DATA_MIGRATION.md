# DMap v2 import and cutover

## Current import

Import [dmap_v2_with_data.sql](../database/import/dmap_v2_with_data.sql) once into an **empty MariaDB 11.4 database**. It creates the normalized schema and loads the mapped snapshot. An older database that already has compatibility tables needs a separate empty target. The original snapshot stays the archive for fields and ancillary modules outside the v2 workflow.

```bash
mariadb -h YOUR_HOST -u YOUR_USER -p YOUR_EMPTY_DATABASE < database/import/dmap_v2_with_data.sql
mariadb -h YOUR_HOST -u YOUR_USER -p YOUR_EMPTY_DATABASE < database/checks/v2_reconcile.sql
```

Expected counts for this export are 2,194 projects, 2,812 tasks, 1,836 changes, 2,308 project-manager links, 8,053 file metadata records, 33,423 workflow events, 7,909 task review records, 410 feedback rows and 61 deferrals. The migration reports one duplicate user-division relationship. Link violation counts should be zero.

Set `DB_NAME` to the new target, then run `npm start` and smoke-test login, project creation and history. Any otherwise eligible account outside Digilabs can create requests. No PMT role variable is required.

The older `dmap_revamp_with_data.sql`, `dmap_revamp_schema.sql`, `001_pmt_indexes.sql` and revamp reconciliation SQL apply to the historical compatibility approach. Use the v2 files above for the current app.

## Mapping

- Organization and catalogs map to departments, users, roles, divisions and category junctions. A duplicate division membership is reported and the first row's link is retained.
- Requests and their managers map to projects and project managers. Tasks reference projects. Legacy issues map to change requests with original task, requester and same-task parent FK.
- Request, task and change files consolidate into work files with one mandatory owner path. Assignment IDs and source file IDs are retained for reconciliation.
- The three activity streams consolidate into workflow events. Project/task/change scope plus the source ID identifies each origin. Historical review rows map to task review events. Ancillary business modules such as leave, sales, master data and reminders remain in the preserved export until their rules are reviewed.
- This SQL imports attachment metadata. Uploaded binaries have a separate migration path. User password hashes are sensitive and the combined SQL stays local and excluded from Git.

## Production cutover

Generate the same import from the latest complete production SQL snapshot once the workflow is accepted. Reconcile the new counts with that new export. Plan a write freeze or final delta before switching production traffic.

```bash
python3 scripts/build-redesigned-database.py /path/to/latest_snapshot.sql \
  --output database/import/cutover/dmap_v2_with_data.sql
```

The generator and current snapshot mapping ran offline. MariaDB DDL commits independently. If live import interrupts before completion, use an empty target for the retry. Live MariaDB import and performance verification remain pending.
