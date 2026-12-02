# DMap requirements

Baseline from the owner PDF, version 1.0 dated 2 December 2026.

## Confirmed baseline

- Preserve project, task and change history, prior submissions, attachments, feedback and review decisions.
- PMT requests work. Managers accept requests, create and assign tasks and review artist submissions. Artists accept assignments and submit work. Manager rejections require a reason. PMT can approve manager-approved work or request changes. Revisions go through both review steps again.
- Each change references its original task, with management scope inherited from that task. Support multiple managers on a project and different responsible managers per task.
- Authorized creative leads can cover managers. Incoming authorized owners must see the current and historical records within their assigned scope. Original actor identities and timestamps must remain intact.
- Apply scoped backend access including file downloads. Enforce valid transitions and record actors, timestamps, prior state, new state and reasons. Transactional operations must tolerate retries and competing submissions or decisions.
- Use Node.js, HTML, CSS, JavaScript, Sequelize, Redis and the legacy database engine. Reuse the existing admin panel where feasible.
- Include authentication, scoped authorization, file uploads, notifications, diagnostics and business audit events. Centralize error handling and validate requests. Preserve attachment links and reconcile staged migration results.
- Maintain Markdown documentation as work progresses. Audit first, then seek approval for design and implementation.

## Proposed

Modular REST architecture, temporary delegation with effective dates, permanent ownership transfer, versioned deliverables, candidate status lists and storage abstraction. Redis use cases, the admin role and project completion rules require confirmation.

## Requester eligibility clarification

Any eligible signed-in user can create a request unless they belong to the Digilabs department. Requester eligibility does not require a dedicated PMT job role.
