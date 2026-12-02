# Backend architecture

- `src/config` validates runtime configuration and supports both Redis URL and legacy host/port environment settings.
- `src/middleware` handles HTTP errors, data validation and typed PMT list filters.
- `src/models` maps verified existing tables to Sequelize models and associations. Runtime startup connects to the database. Schema changes are applied through migrations.
- `src/modules/auth` handles sign-in, session authorization and sign-out.
- `src/modules/work-requests` contains endpoint wiring, request creation service and owner-scoped list repository.
- `public/pmt` contains the responsive, same-origin PMT UI.
- `database` contains versioned MariaDB changes, reconciliation and rollback.

List filters support status, priority, request type, project or brand prefix, sort, page and page size. User scope is always taken from the verified session. Sort and filter columns use fixed choices. Sequelize builds filter queries. Search compares a character-length prefix literally, including percent and underscore characters.
