# Backend: cross-cutting (rate limits, logging, security, OWASP)

## Cross-cutting

**Validation:** every request is parsed by its contract (params, query, body); Zod errors → 400 problem with field paths. Bodies: JSON only, 100 kB max (`express.json`); webhooks raw. `helmet` defaults; `x-powered-by` off.

**Rate limiting** (key = user id when signed in, else `clientIpOf(req)`):

| Layer | Limit |
|---|---|
| Traefik (`/api`, per IP from the last `X-Forwarded-For` entry, which CloudFront appends) | Coarse flood guard, e.g. 20 req/s, burst 50 |
| ~~Better Auth (DB storage)~~ → our own (`shared/rate-limit.ts`, table `rate_limit.counters`, 30 Dec 2026: the library only counts per IP; ours counts per email too, and per /64 with IPv6; the numbers: `modules/auth/limits.ts`) | Code sending: per email + per IP; sign-in attempts; built-in rules. Passwords (21 Dec 2026, starting values): sign-in 10 / 15 min per email and 30 / 15 min per IP; sign-up and reset requests 5 / hour per email, 20 / hour per IP; codes 60 s apart, 5 / hour per email; `verify-email` and `reset-password` 20 / 15 min per IP (on top of 5 tries per code); `change-password` 5 / 15 min per user. Answers 429, never a lockout. |
| ~~express-rate-limit + Postgres store~~ → the same (`rate_limit` schema, `UNLOGGED`) | Checkout 10/min per user (`modules/checkout/limits.ts`, 31 Dec 2026); uploads 100/hour; reports 10/day; DSA 5/day/IP; demo 3/hour/IP; place search 30/min per user (`modules/places/limits.ts`, 2 Jan 2027); handle checks 30/min |

**Logging:** pino + pino-http, JSON. Every line has `requestId`, `userId` (if any), route template, status, duration. **Redacted:** `authorization`, `cookie`, `set-cookie`, `stripe-signature`, emails, request and response bodies (so passwords, codes and reset tokens never appear; reset tokens travel in the URL fragment, which never reaches a server, `auth.md` "Passwords"); no raw IPs (an HMAC of the IP when needed). **No values of database queries** (28 Dec 2026, `apps/api/src/shared/without-values.ts`): Drizzle and Postgres put them in their errors, so a logged error loses its values, the row Postgres shows, its hint and a value it quotes because it can't read it, and keeps the query, the table, the code and the stack trace. This works for an error logged alone or as `err`: never log one under another name, and never copy a database error's message into a text of your own (use `cause`). A value written into the SQL text itself would still show: always pass it as a parameter. A crash goes through the same cleaning: every entry point in `apps/api/src/` imports `shared/log-crashes.ts` first, or Node would print the error itself, values included. Level `info` in prod. The web server logs an address no route matches as one JSON line without the query string, and its own errors with their stack trace; a 404 our own code answers logs nothing, so these lines don't count all 404s (27 Dec 2026, `apps/web/app/lib/server/log-error.server.ts`). Retention follows Grafana Cloud (14 days, privacy policy).

**Metrics** (prom-client on 9464, scraped by Alloy): HTTP RED (histogram by method + route template + status class), pg pool usage, pg-boss queue depth and failures, SQS messages processed and age, webhook events by type and result, CloudFront paths invalidated this month, business counters (sign-ups, publishes, purchases, revenue cents, refunds, **blocked buy attempts by country** to decide when to add UK / US / Switzerland). Label sets kept small (< 10k series).

**Tracing (step 2):** OpenTelemetry Node SDK (http, express, pg) → Alloy (OTLP) → Tempo, ~20% head sampling; trace id added to logs.

**Sentry:** ~~`@sentry/node` for errors only (`tracesSampleRate: 0`, OpenTelemetry owns tracing), `sendDefaultPii: false`, `beforeSend` strips headers, cookies and bodies~~ → our own small tracker, `packages/error-tracking`, built from the core of Sentry's client (decided 28 Dec 2026: `@sentry/node` needs 29 MB more per pod, and is made for tracing and reading requests). Errors only; release = image tag; data in the EU, on the free plan (5,000 errors a month).
- **What is sent:** a crash, and a 500 nobody expected (`shared/errors.ts`). Not a 404 or another refusal (a request Express can't read is the sender's mistake too), not an answer we chose such as 503 (the uptime check watches that), and nothing from the Jobs: a failed one is a failed release or a missing backup, which have their own alerts.
- **What is in it:** only the fields listed in `allowed-event.ts`: the error's type and message, its causes, the places in the code, the release, the route as the code names it, and the request id, which finds the line in the log. Never a request, header, cookie, body, address or machine name. The message goes through `withoutValues` like in the log, then loses email and IP addresses, positions, long keys and what follows `?` or `#` (`private-data.ts`). Nobody can recognise a name in a text: never put one in an error's message.
- **How often:** each error once a day per pod, told apart by the place in the code and not by its text; only so many different ones a day; and one crash an hour (the numbers: `server.ts`, `crash.ts`). So one broken page can't use up the month's 5,000, and a stranger who causes errors in our app can't either. Someone who writes to Sentry's public address directly can (`frontend/platform.md` "Not covered"). The log has them all.
- **The web server** (`apps/web/server/`) sends its crashes and the failures of a page the same way. The browser: `frontend/platform.md` "Errors in the browser".
- **When Sentry is down:** nothing waits for it, except a crash, for a moment (`server.ts`).
- **Where it is set:** `sentry.dsn` in the chart's `values-prod.yaml`. Without it, nothing is sent.
- **By hand in Sentry** (28 Dec 2026), project `samepins`, one for all parts (tag `part`: `api`, `web-server`, `browser`):
  - An email for each new error, and for one that comes back after it was marked as fixed.
  - For the whole organization: never store IP addresses, and remove `$user.geo.**`. Without that rule Sentry adds a place it works out from the connection, whatever we send.
  - Sentry's standard alert is off for this project: it would send a second email for the same error.
  - The month's 5,000 errors are shared with the organization's other projects.

**Config and secrets:** `shared/config.ts` parses `process.env` with Zod at startup and exits on any error. Secrets from **SSM via External Secrets** → k8s Secret → env: `DATABASE_URL` (`rti_app`; only the migration Job and, since 31 Dec 2026, the sample-guide Job get `DATABASE_OWNER_URL`, `rti_owner`), `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `STRIPE_LIVE_SECRET_KEY`, `STRIPE_TEST_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET_LIVE/TEST` (these four are optional, so a missing one never stops the API; `STRIPE_MODE`: `stripe.md` "Setup", 30 Dec 2026), `TURNSTILE_SECRET`, `CLOUDFRONT_KEY_PAIR_ID` (not a secret, in the Helm values) + `CLOUDFRONT_PRIVATE_KEY` (optional too: without them photo links have no signature, 31 Dec 2026), `IP_HMAC_KEY`~~, `SENTRY_DSN`~~. Non-secret settings in Helm values (`SENTRY_DSN`: every browser gets it, so it is no secret, decided 28 Dec 2026; bucket, queue URL, distribution id, `VAT_SCHEME`, `ROLES`). AWS access through IRSA (no keys). Rotating a secret = update SSM, wait until External Secrets has copied it (it looks at intervals), then `kubectl rollout restart`.

**Health and shutdown:**
- `live`: the process answers (no dependencies). `ready`: DB ping (cached 5 s) and not shutting down. `startupProbe` for slow starts. Public `/api/health` (uptime checks through CloudFront).
- **Database restart:** the API keeps running. `ready` fails until the database answers again, and the pool reconnects by itself (`shared/db.ts`, 26 Dec 2026).
- **SIGTERM:** readiness → failing; wait ~5 s (endpoints leave Traefik); `server.close()` + close idle keep-alive connections; stop SQS polling (finish in-flight messages); `boss.stop({ graceful: true })`; close the pg pool; exit. `terminationGracePeriodSeconds: 30`. Unfinished jobs are retried by pg-boss; unfinished SQS messages reappear after the visibility timeout.

**OWASP Top 10:2025 checklist:**

| Risk | Controls |
|---|---|
| A01 Broken Access Control | Ownership in repository queries (404 for others' ids); role guards; the access rule in one repository function; preview projection + response schemas as allowlists; signed photo URLs; `public_guides` view; demo fence in the DB; API tests per role for every endpoint |
| A02 Security Misconfiguration | Config parsed at startup; helmet; no stack traces; Scalar UI shows only public contract info; Pod Security "restricted", read-only FS; only CloudFront reaches the node |
| A03 Software Supply Chain Failures | pnpm lockfile, Dependabot, Trivy + ECR scans, gitleaks, pinned base images, minimal dependencies |
| A04 Cryptographic Failures | Passwords hashed with Argon2id (`auth.md` "Passwords"); verification codes stored hashed; HTTPS end to end; Better Auth secret from SSM; IPs stored only as HMAC; no secrets in logs or Sentry; Stripe and Turnstile verified server-side |
| A05 Injection | Drizzle parameterised queries (raw SQL only through tagged templates); Zod on every input; React escapes output; emails rendered by React Email |
| A06 Insecure Design | Threat-modelled flows (`flows.md`); state machines in the DB; money frozen by grants; rate limits; limits on uploads |
| A07 Authentication Failures | ~~No passwords; 6-digit codes with 10 min expiry and 5 tries~~ → passwords 12–128 characters checked against leaked passwords, Argon2id, email verified by a 6-digit code (10 min, 5 tries), reset links 1 h single use, ~~no enumeration~~ → signing up, sending a code and signing in don't tell whether an email has an account, with one small leak accepted (30 Dec 2026, `auth.md` "Sign-up"), sessions revoked on password change and reset (21 Dec 2026, `auth.md` "Passwords"); Turnstile; rate limits per email + IP, no lockout; session revocation on suspension; fresh session for deletion |
| A08 Software or Data Integrity Failures | Stripe webhook signatures; SQS messages validated by schema; OIDC-only CI deploys; image tags in git (Flux) |
| A09 Logging & Alerting Failures | Audit log for every moderation, refund and role action; structured logs with request ids; alerts on error rate, webhook failures, DLQ, CronJob failures |
| A10 Mishandling of Exceptional Conditions | One error handler; transactions roll back on any error; fail closed (missing country header blocks buying, missing consent blocks sign-up); retries with idempotency; graceful shutdown |
