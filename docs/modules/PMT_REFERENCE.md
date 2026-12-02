# Existing PMT app walkthrough

Read-only walkthrough of the signed-in reference app on 2 December 2026. Navigated the PMT screens with the supplied Chrome session. No request was submitted and no credentials or record contents were saved.

| Screen | Observed behavior |
|---|---|
| Projects | Own project cards with project search and status/filter controls. Selecting a card opens a project detail screen with tasks. Browser reads the owner-scoped request list and project detail endpoints. |
| New Work Request | Separate screen reached through New. Form asks for a project name, description, brand, request type, project type and how planned the request is. Browser loads request types and brief option catalogs. Reference backend tests document multipart create with brief data and attachments. Submission confirmation and resulting notifications were not exercised against production. |
| My Team | Project search over division requests. The observed endpoint is the division-wide project list. The v2 design needs explicit server-side division scope for both list and detail. |
| Activity | Separate activity search and Activity Link control. The browser fetches a dedicated activity endpoint, so this screen represents the activity module, distinct from project audit events. |
| Profile | Separate signed-in profile screen. Reference test notes document a Completed Projects section. The legacy tests report unreliable completion dates and cancelled items appearing among completed projects. |

## Analytics scope

The reference backend contains category dashboard metrics for ongoing projects, tasks and changes, upcoming deadlines in seven days, assigned creative contact and the linked divisions. The manager-only per-project analytics endpoint computes task totals, latest deadline and estimated turnaround time. Projects detail in the PMT browser fetched the project endpoint. A dedicated PMT analytics screen was not observed. For a PMT analytics implementation, confirm the intended audience and labels before exposing manager metrics. Use unique project counts, status-aware completion dates and request/department scope.

Suggested implementation order for the walkthrough is Projects and project detail, request form refinements, division-scoped My Team, Activity, then Profile. Analytics can follow project detail once definitions and access are confirmed.

[Reference PMT Projects](https://dmap.alembicdigilabs.com/dashboard/pmt/projects)

## Projects landing and task segments

A second signed-in walkthrough opened the In Progress URL and inspected both status tabs. The In Progress request filters are `in_progress,accepted,assigned`. Pending sends `pending`. In-progress cards display separate shaded segments, including filled and waiting segments on the inspected card. PMT requested that a task in progress pulse, while a completed task stays filled. No production writes were performed.

## Navigation and layout review

The latest signed-in walkthrough covered Projects, Pending, Team Projects, Activity, Profile, New Work Request and project detail. Projects are full-width rows with task bars, deadline and review badges, search and status filters. The form shows a 10–100 word brief, a brand limit and a planning priority field. Activity shows active/archive tabs, audience, dates, descriptions and link rows. Profile offers completed projects plus ancillary links. The revamp follows these navigational patterns with its own blue glass styling. PMT audit history was explicitly removed from the UI and requester API.

## Project detail and manager-shared work

Opened a reference project with tasks awaiting PMT approval. The PMT project detail uses four tabs on the same route.

| Tab | Observed purpose |
|---|---|
| Tasks | Project task status and progress. Reference test notes report no PMT review actions from individual task rows. |
| Output | Manager-shared task output, with Request Change and Approve on items ready for PMT review. Reference workflow tests show the original output and later versions are reviewed here. |
| Change | Separate view for change requests. The inspected project did not show review controls in this tab. |
| Details & Resources | Project details, including deadline and description, with a separate resource area. |

The browser fetched project data through the requester project-detail endpoint. Review controls appeared in Output. No approval, change request or file write was sent. PMT should continue to have no audit history tab. When porting the review flow, expose manager-shared deliverables separately from PMT reference files, and show approval or change actions only when the item is ready for PMT review.
