---
name: db-migration
description: Change the database schema safely (Drizzle schema + zero-downtime migration + tests + docs). Use for any table, column, index, constraint or function change.
argument-hint: "[what changes]"
---
# DB change: $ARGUMENTS

Read the `docs/MAP.md` rows "Database" (area basics) and "Change the database schema".

1. **Expand → contract.** Old and new API pods run together, so a change must work with both: add first, move readers and writers, remove in a later release.
2. **Test first** against real Postgres + PostGIS (Testcontainers): constraints reject bad data, defaults and state rules hold.
3. **Change the Drizzle schema** in `packages/db` and generate the migration with drizzle-kit. Review the SQL by hand (locks, backfills, indexes `CONCURRENTLY` where needed).
4. Keep integrity rules in the DB (CHECK, FK, unique) when the docs say the DB enforces them.
5. **Update docs in the same change:** the matching `tables-*.md`, and `integrity.md` if a rule moved.
6. Seed data: update `packages/db` seeds if the change affects them.
