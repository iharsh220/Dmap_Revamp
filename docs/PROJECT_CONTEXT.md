# DMap project context

DMap is a project and task management tool being revamped while preserving legacy business records. The owner is providing requirements progressively. Read the [requirements](REQUIREMENTS.md), [database audit](DATABASE_AUDIT.md), [pending requirements](PENDING_REQUIREMENTS.md) and [development progress](DEVELOPMENT_PROGRESS.md) before further work.

The workspace contains the owner requirements PDF and a read-only MariaDB 11.4.14 export. The audit is ready for owner review. The sibling DMap_New checkout is a read-only reference for legacy behavior. The revamp workspace contains an independent Node.js, Express, Sequelize and Redis application for the owner-authorized [PMT slice](modules/PMT.md). Live verification is pending the owner-managed database setup.

The approval gate in the PDF applies to schema redesign, scaffolding and migrations. See [handover](HANDOVER.md).

See [backend architecture](ARCHITECTURE.md), [schema plan](DATABASE_SCHEMA.md), and [staging import and migration](DATA_MIGRATION.md) for the current PMT rollout.

The target is now the normalized MariaDB v2 schema. Import the v2 combined SQL once into an empty target using the [database runbook](DATA_MIGRATION.md). The original snapshot is an offline data source, and production cutover is deferred.
