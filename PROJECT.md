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
cp .env.example .env          # DB_*, REDIS_*, PMT_PUBLIC_URL, EMAIL_*
npm run dev                   # http://localhost:1007/pmt/
npm run check                 # syntax check of src, public, scripts
```

Startup does not migrate anything. The database must already have the v2 schema (`database/redesign/schema.sql` plus `database/migrations/*`).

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
database/                       v2 schema, migrations, import generators, reconciliation checks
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

## Data rules already in v2 (`database/redesign/schema.sql`)

- `projects` holds work requests, `tasks` holds tasks, and `change_requests` replaces the legacy `issue_assignments`. A change belongs to a task, and `parent_change_id` chains revisions.
- `project_managers` keeps manager history (`ended_at`), and `task_managers` handles per-task responsibility. `manager_delegations` lets a lead cover a manager.
- Tasks and changes carry their `review_stage`: `not_started → manager_review → pm_review → final_approved | change_requested`.
- PMT review writes `tasks.review_stage`, `task_review_events` and `workflow_events`. Request change also creates a `change_requests` row.
- Requester eligibility: any department except Digilabs, checked by department name in `src/middleware/requester-eligibility.js`.

## Owner requirements still to implement (database / manager side)

1. **Manager handover:** a manager who takes over a division or project must see all past projects, tasks, changes and events, including the ones the previous manager handled. Visibility must come from division and project scope through `category_divisions` and `project_managers` history, never from `created_by = me`.
2. **Division-locked assignment:** a manager can assign tasks and changes only to users in their own division. The API must enforce this, ideally with a DB guard too.
3. Rename every remaining "issue" to "change request" in the manager and artist modules when they are ported from `../DMap_New`.
4. Port the manager and artist modules (accept/defer, task creation, assignment, submissions, manager review) onto v2 with the rules above.

The full requirements are in `DMap_Revamp_Requirements_Codex.pdf` and [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## Testing notes

- The UI was verified with a mock API at 1440 px, 390 px and 320 px: login, filters, detail tabs, approve and change dialogs, new request submit, team, activity sheet, profile and logout. There were no console or page errors and no horizontal overflow.
- Workspace review and activity endpoints were verified with mocked models. The results covered approve, change request, already reviewed (409), non-owner (403), bad input (400) and cross-division activity (404).
- Not yet run against the live v2 MariaDB and Redis.
