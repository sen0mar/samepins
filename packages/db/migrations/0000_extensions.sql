-- Extensions the schema relies on (docs/database/overview.md "Engine").
-- postgis and pg_stat_statements need a superuser, so bootstrapDatabase() creates them first:
-- here IF NOT EXISTS makes them a no-op, and on RDS (where the owner may create them) it is real.
-- pg_trgm is a "trusted" extension: the owner role creates it here.
CREATE EXTENSION IF NOT EXISTS postgis;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
