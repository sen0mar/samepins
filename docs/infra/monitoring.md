# Infra: monitoring and alerts

## Monitoring

| Layer | Tool | Cost |
|---|---|---|
| Uptime (outside-in, site + a public guide page + `/api/health`, all through CloudFront, every 1–5 min) | UptimeRobot or Grafana Synthetic Monitoring | free |
| Metrics | Grafana Alloy → Grafana Cloud (10k series, 14 days) | free |
| Logs (structured JSON via `pino`, request IDs, no secrets/PII) | Alloy → Grafana Cloud Loki (50 GB/mo) | free |
| Errors (React + Node, with stack traces) | Sentry | free plan |
| Traces (step 2) | OpenTelemetry → Grafana Cloud Tempo | free |
| AWS level | CloudWatch alarms (status check → auto-recovery, CPU credits, photo-Lambda failed queue, SES bounce rate), Budgets, CloudTrail, GuardDuty | free / optional |

- **Measured:** server (CPU, memory, disk, CPU credits), k8s (restarts, OOMKills, failed deploys), API RED metrics (rate, errors, p95 duration), Postgres (connections, slow queries, size), business (signups, guides, sales, revenue).
- **Dashboards:** Overview, Server & cluster, Database, Business.
- **Alerts** — urgent → phone push (Discord/Telegram), warnings → email:

| Alert | Trigger | Urgency |
|---|---|---|
| Site down | 2 failed checks in a row | urgent |
| Error rate | > 5% for 5 min | urgent |
| Backup missing (dead man's switch) | no successful backup in 26 h. Built (26 Dec 2026, `infra/platform/backup-alarm.tf`) as a CloudWatch alarm that emails: S3 announces each dump it received, and 26 hours of silence is the alarm, so it needs neither the server nor Grafana. Phone push joins in step 2.10 | urgent |
| Slow API | p95 > 1 s for 10 min | warning |
| Memory | > 80% for 15 min | warning |
| Pod crash loop | repeated restarts | warning |
| CPU credits | balance ~~near 0~~ → under 75 for 15 min: the email leaves about half an hour at full speed. Built (27 Dec 2026, `infra/platform/server.tf`) as a CloudWatch alarm that emails, so it needs neither the server nor Grafana | warning |
| Disk | > 80% | warning |
| TLS certificate | expires < 14 days | warning |
| Photo processing failing | message in the photo failed-queue (DLQ) | warning |
| Emails bouncing | SES bounce rate rising | warning |
| Leaked-password check down | sign-ups and password changes refused for > 15 min because Have I Been Pwned can't be reached (21 Dec 2026, `backend/auth.md` "Passwords") | warning |
| Cost | ~~forecast > $20~~ → budget `samepins-monthly`, credits not counted: $10 spent, $20 spent, or forecast > $20 (25 Dec 2026) | warning |
| CloudFront requests | > 5M this month (warning), > 8M (urgent): in Grafana. Until then, and as an early warning, CloudWatch emails when 7 days are on pace for it (25 Dec 2026, `security.md` "Detection & audit") | warning / urgent |

- **SLO (showcase):** 99.5% of API requests succeed in < 500 ms per month (~3.6 h error budget), shown in Grafana.
- **Limits:** Alloy ~100–150 MB RAM; 60 s scrape, drop unused metrics to stay < 10k series; 14-day retention (business data lives in Postgres). Grafana Pro ($19/mo) later for longer retention.
