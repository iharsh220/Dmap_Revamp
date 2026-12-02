# Discovery handover

Start with [project context](PROJECT_CONTEXT.md) and [audit](DATABASE_AUDIT.md). Discuss the audit and request legacy source or a staging walkthrough. Resolve the questions in [pending requirements](PENDING_REQUIREMENTS.md) before designing the relevant module.

The audit validated 86,760 row tuples, primary IDs and declared FK targets from the snapshot. Runtime tests, query plans, access controls and uploaded file reconciliation remain pending.

Prepare architecture, schema, workflows, role permissions, migration, decisions and testing documents when their respective phases start. Owner approval precedes redesign and implementation as specified in the PDF.

The initial standalone login and PMT request slice is implemented in this workspace. Follow [PMT setup](modules/PMT.md) to verify it after the owner prepares MariaDB and Redis. Use DMap_New as a source reference.
