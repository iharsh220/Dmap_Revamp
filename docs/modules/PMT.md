# PMT workspace

The standalone revamp serves the workspace at `/pmt/`. Sign in with a verified PMT account, choose a request type and optional project type, add a brief and submit. The workspace lists the signed-in user's requests with their current status. New submissions start in `pending`.

The backend uses Node.js, Express, Sequelize models and managed transactions against the existing MariaDB schema, and Redis for expiring and revoking sessions. Request creation is open to eligible signed-in accounts outside the Digilabs department. Existing bcrypt password hashes are supported. An account's status and verification are checked when it signs in and when it uses its session. The sign-in rate limit is per process and IP.

Request creation resolves active manager and lead roles 2 and 3 via the request-type divisions. Request, manager links, history and attachment metadata use one DB transaction. A failure inside the transaction removes files written by that operation. A commit error has an ambiguous outcome. The service retains files for reconciliation and logs the request ID. Files use generated names and private storage. Up to five files of 10 MB each are accepted. Historical attachment retrieval, email delivery and manager UI are outside this slice. For an ambiguous response, check My requests before retrying.

## Configuration and verification

Install with `npm ci`. Copy `.env.example` to `.env`, point it to your migrated database and Redis,. Run `npm start`, then open `http://localhost:1007/digilabs/dmap/login/` with the default configuration. Startup authenticates service connections. It does not import, migrate or synchronize tables.

`npm run check` passed. Chrome passed sign-in, form validation API feedback, attachment submission, listing and logout at 1440px and 375px against mock responses. Actual Express handlers passed using mocked SQL and Redis, including rejection of unauthorized access and file cleanup on a simulated insert error. Live MariaDB and Redis integration remains unverified. npm audit reports two moderate entries for Sequelize and its transitive UUID dependency.

## Audit events

Every new request records creation with the initial brief and status, one event per routed manager or lead, and an upload event for each attachment. Events store the actor, timestamp and references in the existing `workflow_events` table in the same transaction as the business records. Existing events remain readable. PMT has no audit timeline or audit read endpoint. The underlying history stays in the database for authorized operational use.

Sign-in, sign-out, credential rejection and workspace-access denial emit structured operational logs without credentials or tokens. Retention for these logs depends on the deployment log collector. Later modules must add transactional audit events for their own state changes and confirm who can access the timeline. No extra migration is needed for this ORM and history update.

## Registration and password recovery

The sign-in card includes Create your account and Forgot password. Registration starts with work-email verification. The original registration tab shows Verification pending and unlocks the profile form on verification, including after refresh. Valid profile details create an active account with its divisions in one transaction. Manager and administrator roles require separate assignment.

Configure `DMAP_LOGIN_URL` to the sign-in URL ending in `/login/`, including `BASE_ROUTE` when configured. Use HTTPS outside local development. Set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` and optionally `EMAIL_FROM`. SMTP uses TLS. No schema migration is required.

The app queues verification, password reset and welcome emails in Redis using BullMQ. The worker starts with the app and uses the existing SMTP pool. Transient failures get up to three attempts with exponential backoff. Configure Redis persistence and `maxmemory-policy=noeviction` in production so queued jobs survive restarts and memory pressure does not evict them. Finished jobs are removed.

Verification links expire after five minutes and password reset links after 30 minutes, starting with the first send attempt. Link jobs expire after 15 minutes in the queue. Redis stores the hashed verification and reset keys and consumes them once. The registration page shows a countdown and enables resend after expiry. Once verified, users have an hour to finish signup. SMTP connections are pooled for reuse. Password reset replaces the bcrypt hash and invalidates outstanding sessions and other reset links tied to the former password. Existing sessions from before this update require sign-in again. Account events are written to structured logs without secrets.

## Login audit

After a credential evaluation, the app writes an event in `login_audit_events` for a successful login, invalid credentials or an account-state denial. The row records UTC time, the observed IPv4/IPv6 address, outcome and a user ID when an account matched uniquely. Requests blocked by rate limiting or input validation remain outside this login audit. Passwords, tokens and the submitted identifier are excluded. A session is returned only after the successful login audit is written.

Login audit rows are stored in `login_events`, which is part of the DMap 3 schema ([database/schema.sql](../../database/schema.sql)). Keep access limited to authorized operators.

Set `TRUST_PROXY_CIDRS` only when a known reverse proxy forwards and sanitizes client address headers. Use its IP or the narrow actual proxy CIDR. Otherwise Express records the direct peer address. This also controls login rate-limit IP calculation.

## Projects landing

Successful sign-in opens Projects, with In Progress as the default. The In Progress tab groups accepted, assigned and in-progress requests. Pending awaits manager acceptance, and a new submission brings the user to that tab. All projects retains access to other statuses. Cards show one segment for each non-archived task. Completed tasks are filled, in-progress tasks pulse, and remaining tasks are muted. Reduced-motion preferences disable pulsing. A visible Projects page updates every 25 seconds, with a manual refresh button available. The owner-scoped list fetches task progress in one batch for the current page. Existing v2 indexes and schema are used.

## PMT workspace navigation

Projects uses full-width rows, expandable task summaries, a project detail dialog, and a callout for tasks at the PMT review stage. The detail response checks ownership or shared division membership. My Team shows non-draft projects from shared divisions. Profile reads the signed-in user's role, department and divisions and links to their completed projects. Activity is a read-only, division-scoped feed with Active and Archive views. New requests have a brief word count and a confirmation step before submission.

The Activity screen reads `division_activities` (DMap 3), which supports create, edit and archive/restore. PMT review writes `reviews` and `activity_logs` and creates the next-version change request. See [DATABASE_SCHEMA.md](../DATABASE_SCHEMA.md).

## File preview

Use **Preview** on a supported file selected for a new request or listed under Output, Change or Details & Resources. Images open in a dialog. PDFs use the browser's PDF viewer and also offer a new-tab link. Supported formats are PDF, PNG, JPEG, GIF and WebP, with a 25 MB preview limit for stored files.

For existing attachments, the server verifies the file's project scope, upload status and type from its bytes. Request and change brief files require requester access. Submission previews require the work to have been shared with PMT or reviewed by PMT. New files read from `UPLOAD_DIR`. To enable previews for imported attachments, copy the legacy upload files and configure `LEGACY_UPLOAD_DIR`. Database import carries attachment paths and metadata. No SQL migration is needed for previews.

## Sign-in and workspace URLs

The application root redirects to `/login/`. With `BASE_ROUTE=/digilabs/dmap`, login and workspace URLs sit under that prefix, and APIs use `/digilabs/dmap/api`. A legacy value ending in `/api` is normalized. Old workspace entry URLs under `/api` redirect to their frontend counterparts. Successful sign-in routes non-Digilabs users to `/pmt/`, Digilabs users with the manager workflow role to `/manager/`, and other Digilabs users to `/user/`. Manager and User have separate landing screens while their feature dashboards are pending. Existing PMT deep links still work for eligible users. Session checks use the current database role and department on page load. Existing email link configuration using `PMT_PUBLIC_URL` ending in `/pmt/` is interpreted as the new login URL.

## Responsive lists

Projects, My Team, Completed Projects and Activity use semantic tables at viewport widths of 700px and above. At narrower widths they use cards. Search, filtering and pagination share the same loaded records across layouts. Projects and My Team tables show a completion count and expandable task list for tasks shared with PMT, based on `shared_with_pmt_at`. The mobile project cards provide task progress segments. Activity rows retain edit and archive/restore actions.

### Welcome email and account events

After account activation commits, D-Map queues a welcome email with a sign-in link. An SMTP failure is recorded independently of registration. Existing DMap 3 databases must apply [004_account_events.sql](../../database/migrations/004_account_events.sql). Fresh full imports include the table.

[Recent account events](../../database/checks/account_audit_recent.sql) includes registration verification emails, verification outcomes, completed signup, welcome email results, password reset requests and outcomes, and logout. Events record UTC time, available user ID, a workflow correlation ID, and IP. The audit excludes passwords, raw tokens, and email addresses. Mail success indicates SMTP accepted the message. Login attempts and project activity retain their existing audit tables.
