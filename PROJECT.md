# DMap Revamp — project map

Quick reference so work can resume without re-exploring. Detailed docs live in [docs/](docs/).

## What this is

A revamp of DMap (https://dmap.alembicdigilabs.com), Alembic Digilabs' creative work-request tool. The flow is: **work request → tasks → change requests**.

- PMT users from any department except Digilabs raise work requests.
- A creative manager of the division mapped to the request type accepts the request, creates tasks and assigns them to users in the **same division**.
- Managers review output first, then the PMT approves it or asks for a change.
- Legacy "issue" is now called **change request** everywhere: code, database and UI.

The legacy full backend lives in the sibling folder `../DMap_New`, which serves as the reference implementation. This repository is the faster, stricter rewrite.

## Run

```bash
npm ci
cp .env.example .env          # DB_*, REDIS_*, DMAP_LOGIN_URL, EMAIL_*
npm run dev                   # http://localhost:1007/digilabs/dmap/login/
npm run check                 # syntax check of src, public, scripts
```

Startup does not migrate anything. The database must already have the DMap 3 schema. See **Database (DMap 3)** below to build and import it.

`.env.e2e.local` (git-ignored) holds UAT test accounts for the PMT, the creative managers and the artists. Never commit it.

## Folder structure

```
src/
  server.js                     Express app, Sequelize, Redis, route mounting
  config/environment.js         env validation
  middleware/                   validation, request filters, requester eligibility, errors
  models/index.js               Sequelize models over the v2 schema
  modules/
    auth/                       login, logout, register, verify, forgot/reset, login audit
    work-requests/              request types catalog, my-requests list, create request (+files)
    workspace/                  /workspace API (signed in)
      index.js                  mounts the sub-routers below
      access.js                 division scope: divisionsFor, teammateIds, visibleProject
      projects.routes.js        GET team-projects, GET projects/:id (tasks, changes, output, files)
      review.routes.js          POST projects/:id/review  (PMT approve / request change)
      activities.routes.js      GET/POST/PATCH activities
      profile.routes.js         GET profile
      helpers.js                parseJson, readDate, readUrl
public/pmt/                     PMT single-page app (no build step, ES modules)
  index.html                    shell + CSS links
  css/tokens.css                design tokens (DMap purple, neutral surfaces) per html[data-theme=light|dark]
  css/base.css, components.css, layout.css
  css/pages/*.css               one file per screen
  js/app.js                     entry: auth vs workspace, route table, nav
  js/router.js                  hash router (#/path?query)
  js/core/                      dom.js (h(), icons), api.js (session, fetch), ui.js (toast, modal,
                                segmented tabs + counts, skeletons), format.js (dates, words, debounce),
                                theme.js (System default / Light / Dark, follows device live),
                                palette.js (⌘K command palette + project search),
                                effects.js (pointer spotlight on .spot cards, count-up, tilt)
  js/features/<module>/         auth, projects (list, detail, new-request, completed, shared),
                                team, activity, profile
database/schema.sql             DMap 3 tables (47), keys, foreign keys, checks
database/schema_rules.sql       access view, timeline view, triggers (applied after data)
database/checks.sql             post-import counts + integrity checks
database/import/                generated full import (git-ignored, contains password hashes)
scripts/build-database.py       legacy dump -> database/import/dmap_full_import.sql
scripts/import-database.js      import into an EMPTY database (uses .env connection)
docs/                           requirements, schema, audit, migration, handover
```

To add a new screen, create `js/features/<name>/<name>.js` that exports `render<Name>(page, query)` and returns a cleanup function. Add `css/pages/<name>.css` and link it in `index.html`, then register the route in `js/app.js`. To add a new API, create `src/modules/<area>/*.routes.js` and mount it in that area's `index.js` or in `server.js`.

## Design system

- The look is a calm management tool, not a showcase. It uses the DMap brand purple `#5b21e6` on neutral surfaces: white cards on `#f7f7fb` in light, and `#1a1a22` on `#111117` in dark. Status colours are soft tints. There are no neon gradients and no heavy glass; the aurora background is very faint.
- The shell has a side panel on the left: brand, nav (Projects, My Team, Activity, Profile) with a sliding indicator, and the account menu at the bottom. A slim top bar holds ⌘K search and the theme menu. On mobile a bottom tab bar replaces the side panel.
- Theme preference is stored in `localStorage['dmap.theme']`. Options are System default (the default, follows the device live), Light and Dark.
- Shortcuts: ⌘K / Ctrl+K opens the palette, and N starts a new request when not typing.
- Projects landing: a greeting banner, then 4 KPI tiles (In progress, Pending, Need your approval, Due this week). Clicking a tile applies the matching tab and filter. Cards sit in a 2-column grid.
- Add the `spot` class to a card for a subtle pointer highlight. All motion respects `prefers-reduced-motion`.
- All colours come from `css/tokens.css`. Change the palette there, not in page CSS.

## PMT screens (reference parity)

The SPA uses these routes. Each matches the screen in the live app.

| Revamp route | Reference | Behaviour |
|---|---|---|
| sign-in | `/` | Email / Employee / SAP tabs. Only email works in the revamp. The Continue button stays disabled until the form is valid. Forgot password, Create account. |
| `#/projects?tab=inprogress\|pending` | `/dashboard/pmt/projects` | Search, tabs, Filter menu (All / Upcoming / In Progress / Review Pending By Client). Cards show task segments, a deadline chip, "Task completed, require approval (N tasks)" or "Project ongoing", and an expand control (+) for the task list. The page auto-refreshes every 25 s and has a New button. |
| `#/projects/:id?tab=tasks\|change\|details\|output` | `/dashboard/projectstatus/:id` | Tasks (due or overdue labels), Change (change requests, "No issues yet!"), Details & Resources (PMT details and project details accordions), Output (link and version, Request Change / Approve). Only the requester sees the review buttons. |
| `#/projects/new` | `/dashboard/pmt/jobrequest` | Name, brief (10–100 words), brand (≤ 50), type of work (cards with description), project type, publish targets, audience, uploads, and "How planned" (Visionary=low, Well-timed=medium, Rushed=high priority). A confirm dialog appears before submit. |
| `#/team` | `/dashboard/pmt/myteam` | Division colleagues' projects with search. Cards show requester, brand, status, task bar, due date and pending approvals. |
| `#/team/:id?tab=…` | `/dashboard/projectstatus/:id` (from My Team) | Same 4 tabs as project detail, but opens on Details & Resources and is read-only ("View only", no Approve/Request Change; output shows "Awaiting requester review"). Back returns to My Team. If the project is your own, an "Open as owner" link appears. The reference API returns "no access" for teammates here, so the revamp fixes that view. |
| `#/activity?tab=active\|archive` | `/dashboard/pmt/activity` | Active / Archive tabs with live counts (API returns `counts`). Activity cards. The menu offers Edit and Archive/Restore. New opens a side sheet (name, visible to MR/AM/RM/ZM/HO/ALL, dates, links, description, comment, status). |
| `#/profile`, `#/completed` | `/dashboard/pmt/profile`, `/dashboard/completedwork` | Identity card, Completed projects, and Log out. Guidebook, MR list and Doctor list are marked "Soon" because they have no v2 tables yet. **Apply Leave is Digilabs-only and must never appear for PMT.** |

The live reference backend is `https://alembicdigilabs.in/digilabs/dmap/api`. It uses `work-requests/my-requests`, `work-requests/:id`, `work-requests/division/all`, `request-types`, `work-requests/about-project-options`, `salesusers/activities`, `salesusers/my_sales_users` and `salesusers/my_doctors`.

## Database (DMap 3)

The database is a new design: new tables, every link a foreign key, append-only logs. The old **data** is migrated into it. For details see [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md), [docs/DATA_MIGRATION.md](docs/DATA_MIGRATION.md) and [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

**Flow in tables:** `work_requests` → `tasks` (new work) → `submissions` (artist files and links in `attachments`) → `reviews` (manager, then PMT) → on a PMT change request, a new `change_requests` row (V2, V3…) runs the same cycle. Every step is appended to `activity_logs`.

**Key rules (enforced in the database):**
- A manager may assign only users of their own division (triggers on `task_assignments` and `change_request_assignments`). Cross-division help goes through `task_delegations`.
- A new manager of a division sees all of that division's past work: `v_work_request_access` grants access by current division membership plus request routing. An explicit transfer goes in `manager_handovers`.
- `activity_logs` cannot be updated or deleted.
- File sharing: `attachments.context` is `request_brief` (PMT on the request), `change_brief` (PMT with a change) or `submission` (artist output). `kind` is `file` or `link`, or both on the same submission.

### Import process (the owner runs this)

```bash
# 0. Target must be EMPTY. The 2 Dec test run left 47 empty tables in alembicdigilabs_Digi_dmap_revamp:
#    drop and recreate it first (in phpMyAdmin or the mariadb client):
#      DROP DATABASE alembicdigilabs_Digi_dmap_revamp;
#      CREATE DATABASE alembicdigilabs_Digi_dmap_revamp CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 1. Build the file (about 10 seconds): schema + all data + rules
python3 scripts/build-database.py alembicdigilabs_Digi_dmap_2nd_dec_2026.sql
#    -> database/import/dmap_full_import.sql (about 140 MB)

# 2a. Import with the mariadb client (recommended for speed)
mariadb -h DB_HOST -u DB_USER -p alembicdigilabs_Digi_dmap_revamp < database/import/dmap_full_import.sql
# 2b. ...or with the bundled Node importer (reads host/user/password from .env, refuses a non-empty DB)
node scripts/import-database.js --database alembicdigilabs_Digi_dmap_revamp

# 3. Verify: run database/checks.sql. Every "problem" count must be 0. 39 migration_exceptions are informational.

# 4. Point the app at it: set DB_NAME=alembicdigilabs_Digi_dmap_revamp in .env, then npm run dev
```

- phpMyAdmin import also works, but the file is about 140 MB, so the server upload limit must allow it. The file contains `DELIMITER` blocks for the triggers, which the mariadb CLI and phpMyAdmin both understand.
- Data loads in one transaction with foreign-key checks on: if anything is wrong, nothing is committed. Table creation itself is not transactional, so a failed import leaves empty tables. Drop them (step 0) before retrying.
- The Node importer is slow over a remote connection (one round trip per statement). Use the mariadb client when you can.
- Expected counts: work_requests 2,194 · tasks 2,812 · change_requests 1,836 · submissions 4,527 · reviews 11,036 · attachments 8,691 · activity_logs 33,423 · users 222.

### App code on DMap 3

The models in `src/models/index.js` map to the new tables. The model attribute names stay stable (for example `project_name` maps to the `title` column).
- Request creation writes `attachments` (`request_brief`) and `activity_logs`.
- PMT review writes `reviews`, updates the submission outcome, creates the next-version change request (status `m_pending`), logs everything and auto-completes the request when all live work is approved.
- Project detail returns the latest submission per task and change, with all files, links and notes. There is also a new `GET /workspace/projects/:id/timeline`.

## Owner requirements still to implement

1. Manager module on DMap 3: accept and defer, create tasks, assign (the trigger enforces same division), delegate, review, change requests, and a handover UI that writes `manager_handovers`.
2. Artist module: accept work, then submit with files and/or links (`submissions` + `attachments`), and rework.
3. File download endpoint that authorises through `v_work_request_access` / the PMT rules.
4. Production cutover: take a fresh dump, rebuild, import into a new empty database, run the checks, and copy the uploaded files storage.

## Testing notes

- The UI was verified with a mock API at 1440 px, 390 px and 320 px: login, filters, detail tabs, approve and change dialogs, new request submit, team, activity sheet, profile and logout. There were no console or page errors and no horizontal overflow.
- Workspace review and activity endpoints were verified with mocked models. The results covered approve, change request, already reviewed (409), non-owner (403), bad input (400) and cross-division activity (404).
- DMap 3 import file was generated and split-checked offline (47 tables, 2 views, 4 triggers, 1,450 statements). A live import into `alembicdigilabs_Digi_dmap_revamp` was started and then stopped on the owner's request; the owner runs the import. App code on DMap 3 passes syntax and model-load checks but has not yet run against the imported database.
