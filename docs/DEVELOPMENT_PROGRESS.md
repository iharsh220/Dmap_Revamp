# Development progress

## 2 December 2026

Completed workspace and SQL snapshot discovery. Used workspace file listing, Swift PDFKit extraction after pdftotext was unavailable, ripgrep schema inspection and an ad hoc Python 3 streaming parser. The parser verified tuple shape and INSERT column order and computed exact counts, foreign-key matches and selected duplicates without executing SQL. Git metadata was absent. Added the audit, complete inventory, project context, requirements, pending questions and handover.

Runtime tests and source review are pending legacy source and staging access. Architecture approval is pending. The SQL backup was read in place.

## First implementation slice

The owner authorized login and PMT request creation and clarified that the sibling DMap_New checkout serves as a reference. The frontend was initially created there and then moved to this workspace. The reference checkout's git status was clean after the move. Added an independent Node package, app server, auth and request handlers, responsive workspace and an environment template. No migration was run. [PMT implementation and verification](modules/PMT.md)

## PMT folder structure and database migration

Moved backend handlers into config, middleware and feature directories. Added validated owner-scoped list filtering, corresponding UI controls and a MariaDB index migration with reconciliation, EXPLAIN and rollback. Read only environment key names and detected that the configured database and Redis are non-loopback. Startup validated the env format and identified missing PMT_ROLE_IDS. No remote connections or SQL imports were made. Syntax checks and mocked backend and browser workflows were rerun.

## Sequelize and first audit timeline

Converted current auth and PMT runtime database operations to Sequelize models. Added transactional creation, routing and attachment events to legacy request history, an owner-scoped history endpoint and a timeline in My Requests. Auth outcomes use structured application logs. Syntax checks, Sequelize query-generation inspection, mocked Express handler tests and mocked 1440px/375px browser walkthroughs passed. Mocked tests exercised rollback cleanup and history access scope. Live database and Redis verification remains pending.

## Fresh MariaDB import

The owner requested a new database and a one-file snapshot import. Added a reusable offline generator, schema-only and combined SQL, six workflow tables, and a revamp reconciliation query. Updated Sequelize PMT models to the new table names. The current combined output preserves 86,760 row payloads byte-for-byte. Checked 54 unique table declarations and their FK targets. The imported snapshot and a future cutover remain separate operations. The SQL was generated locally and no database was accessed.

## Requester eligibility

Removed the PMT role allowlist from startup and authentication. Request creation checks the user's department in Express middleware before attachment parsing. The source catalog identifies the Digilabs department. The check uses its name from the associated department record, so it does not depend on a fixed ID. Existing authentication eligibility and manager routing rules still apply. No schema migration is required for this rule.

## Normalized v2 database

Added the independently authored workflow DDL, regenerated the mapped snapshot in one direct SQL file and switched current Sequelize models to v2. Verified offline counts for projects, tasks, changes, events and file ownership mappings. One duplicate membership was reported and retained as one valid link. Added v2 reconciliation and query-plan checks for staging. The original dump remains the archive for unmodeled modules. No database connection or production migration was made.

## Login diagnostics

After a valid password, sign-in now returns distinct messages for unverified email, unavailable account and expired password. Department does not affect sign-in. The Digilabs check still applies to request creation. Syntax and mocked HTTP login checks passed. The current import remains dmap_v2_with_data.sql.

## MariaDB import error 1901

Removed the change-parent CHECK that referenced the auto-increment ID, which MariaDB rejects. Kept the composite foreign key that requires a parent change to belong to the same task. The offline mapper rejects self-parent links and parent cycles, and v2 reconciliation checks self-parent links. Changed the submission generated-column keyword to STORED. Regenerated the combined import and checked that its DDL matches the corrected schema. Live import has yet to be rerun.

## Glass-style PMT interface

Refreshed sign-in, request creation, navigation, attachments, filters and timelines with glass surfaces, a layered CSS background and mobile layouts. Syntax checks passed. Chrome walkthroughs at 1440px and 375px exercised login, request submission, history, filters and logout against mock responses. Reviewed desktop and mobile screenshots. The design update does not require a database migration.

## PMT reference walkthrough and blue theme

Inspected Projects, project detail, New Work Request, My Team, Activity and Profile through the authorized Chrome session. Compared the observed request and division routes with reference source and recorded analytics scope in [PMT reference walkthrough](modules/PMT_REFERENCE.md). Converted the revamp glass palette to blue and navy. Mocked Chrome flows at 1440px and 375px passed after the palette change. No production records were submitted or changed.

## Password visibility control

Added a keyboard-accessible Show/Hide password control to login. The field starts masked and resets to masked on successful sign-in. Syntax and mocked Chrome workflows at desktop and mobile widths passed, including both toggle states.

## Account registration and password recovery

Added PMT sign-in navigation and forms for signup, email verification and forgotten-password reset. Switched Redis session records to include a password fingerprint so a reset invalidates existing sessions. App configuration requires an explicit PMT public URL for SMTP links. Verified with mocked Redis, models and email delivery, and browser flows with mock API responses. No live email was sent and no DB migration was run.

## Persistent login audit

Added the login audit model and migration, appended its DDL to the fresh schema, and regenerated the combined import. The audit writes user ID, UTC timestamp, IP and outcome after credential evaluation. Trusted proxy handling defaults to direct peers. Syntax checks and mocked HTTP tests for success, failures, IPv4 and IPv6, and audit-failure session cleanup passed. Live database migration was not applied.

## Login failure diagnostics and Redis reconnect

Investigated a generic login 500. Read-only probes confirmed the configured user and audit tables were readable and Redis responded to PING. The local server was running a process started before the current auth changes. Added stage-specific sanitized error logging and Redis reconnect after a successful initial connection. Restarted the local server on its configured port. Syntax and mocked login audit checks passed, and the running server returned HTTP 200 for the sign-in page and 400 for missing login fields. The original error cause and a live credentialed login remain unverified.

## Typography and narrow-screen layout

Reduced heading, button and label weights and set form control text to regular weight. Made the mobile login and navigation more compact, stacked request fields and adjusted filters. Reviewed screenshots and passed Chrome walkthroughs at 320px, 375px, 430px and 1440px using mock responses.

## Projects landing and task progress

Re-inspected the authenticated reference In Progress and Pending views, including the exact grouped status query and task segment markup. Updated the revamp login landing, project tabs, task cards, mobile filter layout and task progress refresh. Added owner-scoped Sequelize task reads in one query per project page. Verified live read-only list scope and task counts against the configured v2 database. Browser workflows use mock data. No data migration was required.

## PMT reference flow refresh

Reviewed the signed-in reference screens using Chrome. Added the four primary PMT views, full-width project rows, review-status callouts, project detail, scoped team and profile queries, and a request confirmation. Removed PMT audit history display and route while preserving event writes. Added Activity schema and snapshot import for existing v2 databases. Checked existing staging in read-only mode. Team, profile and project ownership queries passed. Activity schema is pending on that database. Browser workflows were checked with mock data.

## PMT task output walkthrough

Opened a live reference project with manager-shared items awaiting PMT approval and inspected Tasks, Output, Change and Details & Resources. Confirmed review buttons appear in Output. Recorded the tab breakdown and distinction between task status and PMT review. No production mutations or revamp feature changes were made during this walkthrough.
