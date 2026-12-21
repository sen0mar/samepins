---
paths:
  - "packages/db/**"
---
# Database rules

What to read for a task: its row in `docs/MAP.md`.

- The Drizzle schema in `packages/db` is the source of truth. When it changes, update the matching `docs/database/tables-*.md` in the same change.
- Migrations are zero-downtime (expand → contract), because 2 API replicas run old and new code side by side (`docs/database/operations.md`).
- Rules the DB enforces (constraints, CHECKs, FKs, state machines) stay in the DB. Never move them into app code only.
- Deletion, erasure and retention follow `docs/database/integrity.md`. Never hard-delete what it says to keep.
- Test against real Postgres + PostGIS (Testcontainers), never a mock.
