-- What the app may do with the tables of 0001_accounts.sql, table by table: a new one starts
-- closed. The backup role reads everything already (packages/db/src/bootstrap.ts).
GRANT USAGE ON SCHEMA auth, app, rate_limit TO rti_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON auth."user", auth.session, auth.account, auth.verification TO rti_app;
--> statement-breakpoint
-- No DELETE: a profile only goes with its user.
GRANT SELECT, INSERT, UPDATE ON app.profiles TO rti_app;
--> statement-breakpoint
-- Read only: what people agreed to never changes. Migrations add new versions.
GRANT SELECT ON app.legal_texts TO rti_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limit.counters TO rti_app;
--> statement-breakpoint
-- Counters change at every try, and losing them in a crash is harmless.
ALTER TABLE rate_limit.counters SET UNLOGGED;
