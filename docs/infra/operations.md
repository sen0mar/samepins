# Infra: storage, incident runbook, trade-offs

## Storage & data durability

- **Servers are disposable, data is not.** Rebuilt from code: EC2, k3s, everything in it, network. Kept separately: S3 (photos, site, backups), ECR, SSM, Route 53, and the database's own EBS disk.
- Replacing the server → the new one attaches the same DB disk (same AZ only; other AZ via snapshot → new volume). Done about once a month for security updates: `infra/README.md` "Update the server". The new server starts Flux and publishes its keys by itself, so the cluster comes back without anyone.
- At Stage 2 the data is copied into RDS once; after that the DB is independent of any architecture.

- **Restoring the database** (from a dump or a disk snapshot), and what to do when a backup is missing: `infra/README.md`. Both kinds of restore were rehearsed on the real server on 29 Dec 2026, with a nearly empty database: a full one takes longer.

## Incident runbook (site down under load)

**What visitors see** (tested on the real site, 26 Dec 2026: only the `web` pod stopped for 14 minutes, then a restart of the server): a page that CloudFront still has stays visible, also long after its cache time (`stale-if-error`, a day for the home page). A page it doesn't have shows "back soon" (503). Each CloudFront location has its own copies, so both happen at once. `/api` keeps working when only `web` is down; it answers with an error when the API or the server is. A normal restart of the server takes the API away for about a minute.

Alerts fire. Check Grafana, then:

| Symptom | Cause | Fix | Time |
|---|---|---|---|
| Broke right after a deploy | Bug | ~~`git revert` → Flux rolls back~~ → usually automatic: the Helm smoke test fails, Flux rolls back, merge the revert PR it triggers; otherwise revert the release PR (`ci-cd.md` "Rollback", 21 Dec 2026) | ~2 min |
| CPU stuck ~20%, slow | CPU credits used up | Switch credits to unlimited (live, pay per use) | ~1 min |
| Pods OOMKilled | Out of memory | Bigger instance type (one Terraform line; disk + IP kept) | ~5 min |
| Still not enough | One machine too small | `worker_count = 1`, more API replicas | ~10 min |
| DB slow | Queries | Indexes; raise CloudFront cache times for public pages | hours |
| `web` pod OOMKilled / slow | SSR memory | CloudFront keeps serving the pages it has (above); raise its memory limit, or switch guide pages to publish-time pre-rendering | ~5 min |

- **Don't enable the `ha` module in an emergency**: until the DB is on RDS, a second server still depends on the first one's database, and big changes mid-outage add risk.
- Scale back down after the spike (hourly billing). If users stay: RDS (Stage 2), then `ha` for good (Stage 3).
- Before launch: k6 load test to know the breaking point; runbook in the repo.

## Accepted trade-offs

- Single server = single point of failure (auto-recovery in minutes; server lost → rebuild + reattach DB disk ~~15–30 min~~ → about 10 min once the user approved it (measured 29 Dec 2026: 8 min 43 s); restore from backup only if the disk is lost; "back soon" page meanwhile).
- Up to 24 h data loss with nightly dumps (can tighten later with more frequent dumps or WAL-G).
- CloudFront is in the path of every request, the API included: a (rare) CloudFront outage stops the app too.
- We run Postgres ourselves; 2 GB RAM is tight; burstable CPU throttles in standard mode.
