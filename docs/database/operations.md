# Database: running it (memory, migrations, seed, tests, backups)

## Running it

### Memory and config (2 GB node, Postgres pod limit 512 MiB)

| Setting | Value | Why |
|---|---|---|
| `shared_buffers` | 128MB | the OS page cache does the rest |
| `effective_cache_size` | 384MB | planner hint only |
| `work_mem` | 4MB | per sort/hash; small queries |
| `maintenance_work_mem` / `autovacuum_work_mem` | 64MB / 32MB | |
| `max_connections` | 40 | 2 API pods × (6 Drizzle + 2 pg-boss) = 16, +8 during a rolling update, CronJobs ~6, migrate 1, backup 1, superuser reserve 3 |
| `max_parallel_workers_per_gather`, `max_parallel_maintenance_workers` | 0 | no memory spikes on 2 burstable vCPUs |
| `jit` | off | saves memory and latency for small queries |
| `random_page_cost` / `effective_io_concurrency` | 1.1 / 200 | gp3 SSD |
| `wal_buffers`, `max_wal_size`, `min_wal_size`, `checkpoint_timeout` | 4MB, 1GB, 128MB, 15min | fits the 10 GB data disk |
| `autovacuum_max_workers` | 2 | |
| `shared_preload_libraries` | `pg_stat_statements` (max 1000) | slow-query dashboard |
| `idle_in_transaction_session_timeout` | 60s | a stuck pod can't hold locks |
| `log_min_duration_statement`, `log_lock_waits` | 500ms, on | |
| `log_parameter_max_length`, `log_error_verbosity` | 0, terse | the values of a slow or failed query (names, streets, session tokens) never reach the log, only its text (28 Dec 2026). The price: no DETAIL, HINT or CONTEXT when looking into an error, a lock or a deadlock. Two things still show: a value written into the SQL text itself, so always pass it as a parameter, and one Postgres can't read (`invalid input syntax for type uuid: "…"`), so check input with Zod first |
| `timezone` | UTC | |
| Role settings | `rti_app` `statement_timeout = 5s` (jobs `SET LOCAL` longer); `rti_backup` none | |

Pod (values in `deploy/charts/postgres`, the source of truth since 22 Dec 2026): memory request = limit (never the first to be evicted), a CPU request but no CPU limit, `/dev/shm` as a small memory `emptyDir`, `pg_isready` probes; it runs as the image's postgres user (uid 999) on a read-only root filesystem. No PgBouncer (RAM). Image: ~~official `postgres:18` + PostGIS 3.6 (see open questions for arm64)~~ → **our own image** `deploy/postgres/Dockerfile`: official `postgres:18` + `postgresql-18-postgis-3` 3.7 from apt.postgresql.org, for arm64 and amd64 (decided 22 Dec 2026: `postgis/postgis` ships amd64 only, and apt only has PostGIS 3.7 for Postgres 18). The same image runs in Docker Compose, the Testcontainers tests and the cluster. It starts as postgres (uid 999), so the official image's `gosu` (only used to drop from root, and flagged by Trivy) is removed (22 Dec 2026). The values in the table above live in `deploy/postgres/postgresql.conf` (code is the source of truth); the table keeps the reasons. Role settings are set with the roles (`packages/db`).

### Migrations (zero downtime with 2 API replicas)

0. ~~**Once per server (and on restore):**~~ → **Before every deploy, and on restore** (decided 22 Dec 2026: a first install that fails halfway would otherwise never bootstrap again, and a rotated database password only reaches Postgres through this step): `bootstrapDatabase()` (`packages/db/src/bootstrap.ts`) runs as the superuser: creates or updates the three roles and their settings, creates the database owned by `rti_owner`, and creates the extensions only a superuser may (`postgis`, `pg_stat_statements`). Two runs at once (a deploy while someone runs `infra/platform/set-up-database.sh`) take turns, through a `pg_advisory_lock` in the database `postgres`, so the superuser's address must always name that one (28 Dec 2026: before, one of them failed with "tuple concurrently updated"). In the cluster it is the `db-bootstrap` Job, a `pre-install,pre-upgrade` hook before `db-migrate` (`node dist/bootstrap.js`, `apps/api/src/bootstrap-job.ts`). Rotating a database password = update it in SSM, then deploy (bootstrap sets it in Postgres before the pods restart). The superuser's is the exception: the Job signs in with it, so after changing it in SSM run `infra/platform/set-up-database.sh` first (`infra/README.md` "Set up the database"). Everything after that runs as `rti_owner`. Migrations run through `runMigrations()` (`packages/db/src/migrate.ts`); the first one (`0000_extensions.sql`) only adds extensions.
1. Change the Drizzle schema in `packages/db/src/schema/` → `pnpm --filter @samepins/db db:generate` (drizzle-kit) → the SQL file is reviewed in the PR. Things drizzle-kit doesn't generate (extensions, triggers, views, functions, grants, `UNLOGGED`) go in custom migrations (`drizzle-kit generate --custom`). Rights are given table by table there: `rti_app` can't touch a new table until a migration says so (`0002_accounts_rights.sql`).
2. CI applies every migration to a fresh Testcontainer and runs the API tests.
3. Deploy: a Helm `pre-upgrade` Job (API image, `node dist/migrate.js` from `apps/api/src/migrate.ts`, `rti_owner`) applies pending migrations under a `pg_advisory_lock`, with `lock_timeout = 5s`. If it fails, the release stops and the old pods keep running. No down migrations: fix forward.
4. **Expand → migrate → contract.** During a rollout old and new pods run together, so each migration must work with the previous app version:
   - add tables, nullable columns or columns with defaults (instant in PG 11+);
   - rename = add new column → write both → backfill in batches (pg-boss) → read new → drop old one release later;
   - NOT NULL = backfill → `CHECK … NOT VALID` → `VALIDATE` → `SET NOT NULL` → drop the check;
   - new CHECK/FK: `NOT VALID` then `VALIDATE`; changing a fixed list = replace the CHECK the same way;
   - indexes: plain `CREATE INDEX` is fine at our sizes (milliseconds); on big tables later, `CONCURRENTLY` in its own non-transactional migration.

### Seed data

- **Reference** (prod too, in migrations): `vat_rates`, `legal_texts`, the first `exchange_rates`.
- **Dev** (`pnpm db:seed`, deterministic: fixed UUIDs, seeded faker): an admin, 2 sellers (one Trusted), 2 buyers, one 16-year-old user (age rules), ~8 guides across JP / IT / ES / PT / TH with pins, a draft, a superseded version with a purchase, refunds, reviews, reports, flags, ECB rates; a few CC0 photos uploaded to MinIO with known hashes. `pnpm db:reset` = drop + migrate + seed.
- **Demo** (prod, `post-upgrade` Job, upserts by fixed ids): a permanent sample seller (`is_demo`, no expiry) with its Stripe test account, the "Sample" guides (content from the user's own trips) and sample buyers. "Try the demo" then creates the 24 h account with a draft guide and fake sales from the sample buyers.
- **The sample guide** (built 31 Dec 2026, step 3.5, `packages/db/src/sample-guide/`): one made-up trip, "Sample: 3 days in Lisbon and Sintra", with drawn pictures (`packages/db/sample-photos/`), sold by the account `@samepins`, which nobody can sign in to. It is a normal guide (`is_demo = false`), because a demo guide may never be on a cached public page or be bought by a normal account. Its seller has the user's Stripe **sandbox** account, so it stops being buyable when `STRIPE_MODE` turns `live`: unpublish it then (9.6), after a release with `sampleGuide.enabled: false` in `values-prod.yaml`: the smoke test looks at this guide, and would roll every later release back. Made up because this repository is public: a real trip here would give away its hidden stops (user decision, 31 Dec 2026).
  - Laptop: `pnpm db:seed`, after `pnpm db:setup`. The larger dev set above comes with the steps that need it.
  - k3d: the same Job, without pictures. The browser tests look there for hidden stops in the real page (`apps/web/e2e/guide.spec.ts`).
  - Prod: the `post-upgrade` Job `sample-guide` (`apps/api/src/sample-guide-job.ts`), which also uploads the pictures. Safe to rerun: a guide that is there stays as it is, so new content needs a new version.
- Per-test data comes from builders in `packages/test-utils`, not from seeds.

### Tests (Testcontainers)

- Vitest `globalSetup` starts **one PostGIS container** (same image as prod; reused locally), runs the migrations into `rti_template`, marks it as a template. Built (22 Dec 2026): helpers in `packages/test-utils/src/database/`; each package that needs a database has a `test/global-setup.ts` that bootstraps and migrates the template (see `packages/db`). One container per test project, kept running between local runs (Testcontainers reuse); stop it with `docker rm -f` on the `dev.samepins.test-project` label. Tests skip disk flushes (`fsync=off`, data on tmpfs). Coverage isn't collected for the test helpers (they run in global setup).
- Each test file gets its own database: `CREATE DATABASE … TEMPLATE rti_template` (~0.1–0.3 s), dropped afterwards; files run in parallel. Tests within a file create unique data with builders, so no cleanup between tests.
- The API connects as `rti_app`, so grants are tested too. Schema tests prove each DB rule fails as expected (e.g. an 18+ preview stop, a demo buyer on a real guide, an update to a frozen version).

### Backups, restore, RDS

- Nightly `pg_dump -Fc` as `rti_backup` (data of ~~`pgboss.archive` and~~ rate-limit tables excluded; pg-boss 12 has no archive table any more, it deletes finished jobs itself, 30 Dec 2026) → S3 (Object Lock, 30 days). Built (26 Dec 2026): the CronJob `backup` in `deploy/charts/postgres`, at 02:15 UTC, with the programs of the Postgres image (`deploy/postgres/*.sh`). The dump is read back in full before it is uploaded, and S3 checks its checksum, so a failed or cut dump never looks like a good one. A new rate-limit table outside the schema `rate_limit` must have a name starting with `rate_limit`, or its data goes into the dump.
- **Tested on every PR** (`packages/db/src/backup/`): dump, restore on a second, empty server, migrations with nothing to do, every row compared. `deploy/k3d/check-backup.sh` runs the job in the throwaway cluster. Checked on the real server on 26 Dec 2026: the job's own dump, of a still empty database, restores on the laptop, only `AdminRole` can read it, and after a server restart Postgres found its data and had been shut down cleanly.
- **Restore:** create the roles → `pg_restore` → run migrations (no-op) → **replay Stripe events created since the dump** through the normal webhook handler (`stripe_events` makes this safe) → orphan-photo cleanup. Paid purchases are never lost even with 24 h of data loss. Practised monthly in a Testcontainer.
- **Move to RDS (Stage 2):** RDS PostgreSQL 18 has the same extensions; recreate roles, dump/restore, change `DATABASE_URL`. Nothing else changes.
