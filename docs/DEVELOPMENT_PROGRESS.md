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

## DMap 3 database redesign

Replaced the v2 schema with a new design ([DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)): 47 tables, every link a foreign key, and composite keys that tie changes, submissions, reviews, files and logs to their task and request. Added `submissions`, `reviews`, a unified `attachments` table (files and links from the PMT and artists), an append-only `activity_logs`, `task_delegations` and `manager_handovers`. Added the `v_work_request_access` view, so a newly appointed division manager sees all previous work. Triggers enforce same-division assignment and log immutability. `scripts/build-database.py` migrates all legacy data into one import file in about 10 seconds, with 39 informational exceptions and no data dropped ([DATA_MIGRATION.md](DATA_MIGRATION.md)). Updated PMT models, request creation, project detail, PMT review and auto-completion for the new tables. Removed the obsolete v2 schema, migrations, checks, generators and import files. The owner runs the live import. A started test import was stopped on request and left 47 empty tables that must be dropped first.

## DMap 3 sales import collision

The full import failed with MariaDB 1062 at the sales email unique key. Offline snapshot checks showed the same two directory rows share a SAP code too. Replaced both unique keys with lookup indexes, preserved the rows and their division links, and added four identity collision notes plus two post-import aggregate checks. Rebuilt the full import. A live database import was not run.

## Attachment previews

Added a shared image and PDF preview dialog to the uploader, project resources, change references and output lists. Added an authenticated blob endpoint with project and submission checks, safe local path resolution and byte-based file detection. The preview does not require database schema changes. Copied legacy binaries are resolved through LEGACY_UPLOAD_DIR.

Chrome fixture tests passed at 1440px and 375px for stored images, embedded PDFs and previewing an image before upload. The endpoint test also verified denial for unauthorized brief access, an invalid stored path and an unshared submission. Syntax and diff checks passed. Live legacy file availability was not verified.

## Separate sign-in and role routes

Moved the common sign-in entry to /login/ and added /pmt/, /manager/ and /user/ routing under BASE_ROUTE. Login and session checks resolve the workspace from department and workflow role. Existing PMT deep links and legacy email-link paths remain supported. Manager and User have landing screens. They have no implemented feature dashboards in this change. No DB migration required.

## Frontend and backend base paths

Set the frontend base to /digilabs/dmap and mounted backend routes at /digilabs/dmap/api. Existing role-page URLs under /api redirect to the new locations. Updated the frontend API client and normalized older email login URLs. The running app passed read-only route checks and a validation-only login smoke check. No schema changes.

## Responsive tables and cards

Added a shared responsive list renderer to Projects, My Team, Completed Projects and Activity. Chrome fixture workflows passed at 1440px, 768px and 375px, including task expansion, search, pagination and switching layouts on resize. Syntax and diff checks passed. No API or schema changes.

## Shared tasks in project tables

Replaced compact task progress segments with shared task names and statuses in the Projects and My Team tables. The Sequelize list includes the manager share timestamp and the table also computes its deadline and approval callout using shared tasks. Mobile cards keep their progress segments.

The table presentation was adjusted after review. Restored the completion count and expandable tasks with no segmented progress bar in the table.

## Registration email setup and error display

The local SMTP fields were configured, and the login URL was missing. Added the local DMAP_LOGIN_URL and confirmed that the transport initializes. Registration and password recovery now expose the explicit email-unavailable response in the UI while unexpected server errors stay masked. Syntax and client response handling passed. No email was sent.

## Registration and forgot-password URLs

Mounted dedicated /register/ and /forgot-password/ pages under BASE_ROUTE and linked them from login. Verified direct navigation, refresh, and browser Back in Chrome against the running local app.

## Email-first registration

Reworked signup to verify a work email first and activate the account after the remaining details and division memberships are saved. The original tab resumes from Redis after refresh. Verification attempts to close its tab with a fallback message. Chrome fixture testing covered refresh, second-tab verification and activation. No live SMTP email was sent.

Registration now uses one department-filtered division dropdown. The backend checks the selected division against the department and writes one membership. The registration browser fixture passed.

Registration verification links now expire in five minutes and the pending page shows a countdown and resend action. Pooled SMTP connections reduce repeated connection setup. Password reset retains its separate 30-minute TTL.

The verification tab now shows a five-second close countdown after verification succeeds. Chrome popup testing confirmed the 5 and 1 second messages and automatic close. The countdown offers a manual close button when the browser blocks it.

Account verification and recovery emails now use separate branded HTML templates with escaped dynamic links, plain-text fallbacks and the D-Map Alerts sender display name. Tested both templates through a mocked SMTP transport.

Added Copy link beside email fallback links. It opens a browser page that copies the original action link or selects it for manual device copy. Chrome verified the copied URL and confirmed that opening the copy page does not consume the verification token.

Verification and password reset emails now share an HTML layout with the Alembic logo centered at the top and the branded banner below the footer. Both JPEGs are embedded inline. Verified template rendering and image placement with Nodemailer's stream transport.

Removed the optional Copy link action and its browser screen from registration and reset emails. Confirmed both templates still render action links and inline branding.

Added a branded welcome email and Sequelize-backed account event service. Registration completion and password reset audit writes share their data transactions. SMTP outcomes have separate records. Added the incremental account-events migration and operator query, and regenerated the full import. Browser fixture verified registration and welcome logging. No live email, migration or account mutation was performed.

Added an optional operator SQL procedure for deleting an unused test account with its division memberships in a single transaction. It verifies the target ID and email and rolls back on protected links. No routine was installed and no user was deleted from a live database.

Login now shows separate messages for unregistered email and incorrect password. Mock HTTP tests verified both responses and the existing failed-login audit writes.

Forgot Password now distinguishes unregistered emails, ineligible accounts, delivery failure and successful SMTP submission. Mock HTTP tests confirmed no email is attempted for an unregistered address and both outcomes are audited.

Registration now gives an explicit @alembic.co.in-only message in the form and API. Mock tests verified external and look-alike domains are rejected and audited before SMTP setup.

Verified signup now restores the same tab's non-password draft after reload, including dependent department choices. Draft data is cleared on restart or completion. The Chrome fixture verified a refresh after filling the form and confirmed the password field remained empty.

## Shared API loader

Connected the branded loading screen to the shared frontend API client. Every request shows the top indicator while pending. Longer foreground requests also open the centered loading dialog. Project refreshes, verification polling and quick search use the non-blocking indicator. Chrome tests at 1440px and 375px verified overlapping requests, failed API responses, background requests and abort cleanup.
