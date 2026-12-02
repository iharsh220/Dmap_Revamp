# DMap v2 relational model

The [normalized MariaDB DDL](../database/redesign/schema.sql) replaces the compatibility import for new development. The app's PMT models target v2. Sequelize aliases preserve the existing frontend API field names.

| Entity | Ownership and linkage |
|---|---|
| Projects | Requester FK plus request category and a valid request/project category pair for typed projects |
| Tasks | Required project and task category FKs |
| Change requests | Required original task and requester FKs. Optional parent change must belong to the same task |
| Assignments | Project managers reference users and projects. Task and change assignments each reference one work item and a user |
| Private file metadata | Each work file has exactly one project, task assignment or change assignment. Submission files reference an exact submission |
| History | Workflow events reference the project and optionally a matching task and change. Related users, managers, tasks and changes have FKs. Historical task reviews have task and reviewer FKs |
| Management scope | Task managers record effective ownership. Delegations reference the project and, when specified, a task within that project |
| Submissions | Unique version per task or change scope. Reviews and files reference the submission. Rejection requires a reason |

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : requests
    PROJECTS ||--o{ PROJECT_MANAGERS : routes
    PROJECTS ||--o{ TASKS : contains
    TASKS ||--o{ CHANGE_REQUESTS : receives
    CHANGE_REQUESTS o|--o{ CHANGE_REQUESTS : parent
    TASKS ||--o{ TASK_ASSIGNMENTS : assigns
    CHANGE_REQUESTS ||--o{ CHANGE_ASSIGNMENTS : assigns
    TASKS ||--o{ SUBMISSIONS : owns
    CHANGE_REQUESTS o|--o{ SUBMISSIONS : scopes
    SUBMISSIONS ||--o{ SUBMISSION_FILES : contains
    SUBMISSIONS ||--o{ SUBMISSION_REVIEWS : receives
    PROJECTS ||--o{ WORKFLOW_EVENTS : records
    TASKS o|--o{ WORKFLOW_EVENTS : scopes
    CHANGE_REQUESTS o|--o{ WORKFLOW_EVENTS : scopes
```

List indexes cover owner, archive flag, status and ID for common request/task/change screens. Separate membership and manager indexes support reverse lookups. History indexes support project, task and change timelines, and the project timeline uses cursor pagination. Live query plans and timing still need validation.

The migration derives project and task scope from the owning change or task. It keeps individual historical assignment IDs where files point to those assignments. Missing or incompatible links are reported in `migration_exceptions`. Existing task and change details such as metrics and version labels have one-to-one linked legacy JSON records. Historic approvals remain in task reviews and change events. New submission and delegation records will be used when those workflows are implemented.

[Data mapping and import](DATA_MIGRATION.md)
