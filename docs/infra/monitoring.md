# Infra: monitoring and alerts

## Monitoring

| Layer | Tool | Cost |
|---|---|---|
| Uptime (outside-in, site + a public guide page + `/api/health`, all through CloudFront, every 1–5 min) | ~~UptimeRobot or Grafana Synthetic Monitoring~~ → **UptimeRobot** (decided 27 Dec 2026: its free plan allows commercial sites, and rings the phone for "down" and "back up"), every 5 min: the home page and `/api/health`; a guide page joins when it exists. Set up by hand | free |
| Metrics | Grafana Alloy → Grafana Cloud, in France (10k series, 14 days) | free |
| Logs (structured JSON via `pino`, request IDs, no secrets/PII) | Alloy → Grafana Cloud Loki (50 GB/mo, 14 days) | free |
| Errors (React + Node, with stack traces) | Sentry, in the EU (decided 28 Dec 2026). It emails about each new error, and about one that comes back after it was fixed. What is sent: `backend/cross-cutting.md` "Sentry" | free plan |
| Traces (step 2) | OpenTelemetry → Grafana Cloud Tempo | free |
| AWS level | CloudWatch alarms (status check → auto-recovery, CPU credits, photo-Lambda failed queue, SES bounce rate), Budgets, CloudTrail, GuardDuty | free / optional |

- **Measured:** server (CPU, memory, disk, CPU credits), k8s (restarts, OOMKills, failed deploys), API RED metrics (rate, errors, p95 duration), Postgres (connections, slow queries, size), business (signups, guides, sales, revenue).
- **Dashboards:** Overview (built 27 Dec 2026), Server & cluster, Database, Business.
- **As code** (27 Dec 2026): `deploy/monitoring/` is Alloy, `deploy/grafana/` the dashboard and the alerts. A merge that changes the second sends them to Grafana (`.github/workflows/grafana.yml`), over what is there: a change made in Grafana itself is lost. By hand, because they hold addresses: the contact points `Discord` and `Email`, and UptimeRobot (`infra/README.md` "Monitoring").
- **Alerts** — urgent → phone push (~~Discord/Telegram~~ → Discord; "site down" comes from UptimeRobot's own app), warnings → email. Built so far: the rows marked 27 Dec 2026 or "Built"; the rest is step 9.1:

| Alert | Trigger | Urgency |
|---|---|---|
| Site down | ~~2 failed checks in a row~~ → a failed check that fails again up to 3 times, from other places, within seconds (27 Dec 2026: that is how UptimeRobot works) | urgent |
| Database down | Postgres isn't running, or the server runs without the database disk, for 5 min (27 Dec 2026) | urgent |
| Release not applied | for 30 min Flux couldn't apply the released version, or couldn't read GitHub, so a merged release may never start (27 Dec 2026) | urgent |
| Error rate | > 5% for 5 min | urgent |
| Backup missing (dead man's switch) | no successful backup in 26 h. Built (26 Dec 2026, `infra/platform/backup-alarm.tf`) as a CloudWatch alarm that emails: S3 announces each dump it received, and 26 hours of silence is the alarm, so it needs neither the server nor Grafana. Phone push joins in step 2.10 | urgent |
| Disk copy missing | no finished daily copy of the database disk in 28 h, whether it failed or never started. Built (28 Dec 2026, `infra/platform/snapshot-alarm.tf`) as a CloudWatch alarm that emails; AWS counts the finished copies itself | warning |
| Open to the outside | Access Analyzer finds something that people outside the account can reach, and that isn't one of our own known roles. Built (28 Dec 2026, `infra/platform/finding-alert.tf`; `security.md` "Detection & audit") | warning |
| New error | Sentry sees an error for the first time, or again after it was marked as fixed. Built (28 Dec 2026, set by hand in Sentry, which sends the email; `backend/cross-cutting.md` "Sentry") | warning |
| Slow API | p95 > 1 s for 10 min | warning |
| Memory | ~~> 80%~~ → less than 100 MB available for 15 min (decided 27 Dec 2026: at rest the server already uses about 85%, so the old alert would never stop) | warning |
| Pod crash loop | ~~repeated restarts~~ → 3 in an hour. Two alerts: one for a pod that dies at once (Kubernetes makes it wait before each new start), one for a pod that runs a while first (27 Dec 2026) | warning |
| CPU credits | balance ~~near 0~~ → under 75 for 15 min: the email leaves about half an hour at full speed. Built (27 Dec 2026, `infra/platform/server.tf`) as a CloudWatch alarm that emails, so it needs neither the server nor Grafana | warning |
| Disk | > 80% for 15 min (27 Dec 2026) | warning |
| TLS certificate | expires < 14 days (27 Dec 2026) | warning |
| No numbers, no logs | two alerts: one of Alloy's four sources of numbers, or all logs, silent for 10 min. The other Grafana alerts are then partly blind (27 Dec 2026) | warning |
| Nightly check missing | GitHub didn't run `nightly.yml` for ~~30 h~~ → 36 h: each run tells Grafana "I ran" (decided 27 Dec 2026; its first scheduled night started 6½ hours late, and 30 h would call that missing) | warning |
| Photo processing failing | message in the photo failed-queue (DLQ). Built (2 Jan 2027, `infra/platform/photos.tf`) as a CloudWatch alarm that emails. What to do: `infra/README.md` "Photos that fail" | warning |
| Emails bouncing | SES bounce rate rising | warning |
| Leaked-password check down | sign-ups and password changes refused for > 15 min because Have I Been Pwned can't be reached (21 Dec 2026, `backend/auth.md` "Passwords") | warning |
| Cost | ~~forecast > $20~~ → budget `samepins-monthly`, credits not counted: ~~$10 spent, $20 spent, or forecast > $20 (25 Dec 2026)~~ → forecast > $28, $28 spent, or $40 spent (decided 28 Dec 2026: the budget counts VAT, and a normal month is about $24 with it, $26.75 once the world map is there, so the old amounts would have written every month) | warning |
| CloudFront requests | > 5M this month (warning), > 8M (urgent): in Grafana. Until then, and as an early warning, CloudWatch emails when 7 days are on pace for it (25 Dec 2026, `security.md` "Detection & audit") | warning / urgent |

- **SLO (showcase):** 99.5% of API requests succeed in < 500 ms per month (~3.6 h error budget), shown in Grafana.
- **Private data:** our code must not log it (`backend/cross-cutting.md` "Logging"), and Postgres leaves the values of slow and failed queries out of its log (`database/operations.md` "Memory and config", 28 Dec 2026). As a last net, Alloy takes out email and IP addresses, positions, passwords, tokens and the values of failed or slow database queries before anything leaves (`deploy/monitoring/config.alloy`). A name or a street in another log line has no shape it could recognise; `deploy/k3d/check-monitoring.sh` tries each on every PR that changes `deploy/`, and on `main`.
- **Limits:** Alloy ~~about 100–150 MB RAM~~ → 55–95 MiB of RAM (measured 27 Dec 2026; hard limit 150; 121 series in use); 60 s scrape, drop unused metrics to stay < 10k series; 14-day retention (business data lives in Postgres). Grafana Pro ($19/mo) later for longer retention.
