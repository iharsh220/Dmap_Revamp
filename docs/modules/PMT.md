# PMT workspace

The standalone revamp serves the workspace at `/pmt/`. Sign in with a verified PMT account, choose a request type and optional project type, add a brief and submit. The workspace lists the signed-in user's requests with their current status. New submissions start in `pending`.

The backend uses Node.js, Express, Sequelize models and managed transactions against the existing MariaDB schema, and Redis for expiring and revoking sessions. Request creation is open to eligible signed-in accounts outside the Digilabs department. Existing bcrypt password hashes are supported. An account's status and verification are checked when it signs in and when it uses its session. The sign-in rate limit is per process and IP.

Request creation resolves active manager and lead roles 2 and 3 via the request-type divisions. Request, manager links, history and attachment metadata use one DB transaction. A failure inside the transaction removes files written by that operation. A commit error has an ambiguous outcome. The service retains files for reconciliation and logs the request ID. Files use generated names and private storage. Up to five files of 10 MB each are accepted. Historical attachment retrieval, email delivery and manager UI are outside this slice. For an ambiguous response, check My requests before retrying.

## Configuration and verification

Install with `npm ci`. Copy `.env.example` to `.env`, point it to your migrated database and Redis,. Run `npm start`, then open `http://localhost:1007/pmt/` with the default port and no BASE_ROUTE prefix. Startup authenticates service connections. It does not import, migrate or synchronize tables.

`npm run check` passed. Chrome passed sign-in, form validation API feedback, attachment submission, listing and logout at 1440px and 375px against mock responses. Actual Express handlers passed using mocked SQL and Redis, including rejection of unauthorized access and file cleanup on a simulated insert error. Live MariaDB and Redis integration remains unverified. npm audit reports two moderate entries for Sequelize and its transitive UUID dependency.

## Audit events

Every new request records creation with the initial brief and status, one event per routed manager or lead, and an upload event for each attachment. Events store the actor, timestamp and references in the existing `workflow_events` table in the same transaction as the business records. Existing events remain readable. PMT has no audit timeline or audit read endpoint. The underlying history stays in the database for authorized operational use.

Sign-in, sign-out, credential rejection and workspace-access denial emit structured operational logs without credentials or tokens. Retention for these logs depends on the deployment log collector. Later modules must add transactional audit events for their own state changes and confirm who can access the timeline. No extra migration is needed for this ORM and history update.

## Registration and password recovery

The sign-in card includes Create your account and Forgot password. Registration requests verification by email. After verification, the account is created with pending status. An administrator must assign the proper department and approve the account before sign-in. An approval UI is outside the current PMT slice.

Configure `PMT_PUBLIC_URL` to the sign-in URL ending in `/pmt/`, including `BASE_ROUTE` when configured. Use HTTPS outside local development. Set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` and optionally `EMAIL_FROM`. SMTP uses TLS. No schema migration is required.

Verification links expire after one hour and password reset links after 30 minutes. Redis stores the hashed token key and consumes it once. Password reset replaces the bcrypt hash and invalidates outstanding sessions and other reset links tied to the former password. Existing sessions from before this update require sign-in again. Account events are written to structured logs without secrets. 

## Login audit

After a credential evaluation, the app writes an event in `login_audit_events` for a successful login, invalid credentials or an account-state denial. The row records UTC time, the observed IPv4/IPv6 address, outcome and a user ID when an account matched uniquely. Requests blocked by rate limiting or input validation remain outside this login audit. Passwords, tokens and the submitted identifier are excluded. A session is returned only after the successful login audit is written.

Apply [002_login_audit.sql](../../database/migrations/002_login_audit.sql) to an existing v2 database before restarting. Fresh combined imports include the table. Inspect recent events with [login_audit_recent.sql](../../database/checks/login_audit_recent.sql). Keep access limited to authorized operators. Login audit starts when this release is deployed.

Set `TRUST_PROXY_CIDRS` only when a known reverse proxy forwards and sanitizes client address headers. Use its IP or the narrow actual proxy CIDR. Otherwise Express records the direct peer address. This also controls login rate-limit IP calculation.

## Projects landing

Successful sign-in opens Projects, with In Progress as the default. The In Progress tab groups accepted, assigned and in-progress requests. Pending awaits manager acceptance, and a new submission brings the user to that tab. All projects retains access to other statuses. Cards show one segment for each non-archived task. Completed tasks are filled, in-progress tasks pulse, and remaining tasks are muted. Reduced-motion preferences disable pulsing. A visible Projects page updates every 25 seconds, with a manual refresh button available. The owner-scoped list fetches task progress in one batch for the current page. Existing v2 indexes and schema are used.

## PMT workspace navigation

Projects uses full-width rows, expandable task summaries, a project detail dialog, and a callout for tasks at the PMT review stage. The detail response checks ownership or shared division membership. My Team shows non-draft projects from shared divisions. Profile reads the signed-in user's role, department and divisions and links to their completed projects. Activity is a read-only, division-scoped feed with Active and Archive views. New requests have a brief word count and a confirmation step before submission.

Existing v2 databases can import [Activity setup with snapshot data](../../database/import/dmap_v2_activity_with_data.sql) to enable the Activity screen. The current combined v2 SQL includes it for fresh installs. Activity management, PMT review mutations, and the ancillary profile modules remain outside these screens.
