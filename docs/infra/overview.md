# AWS architecture & budget — summary for the hub

> **Status: FINAL — agreed with the user on 19 Dec 2026.**
> Full beginner-friendly explainer with diagram: https://claude.ai/artifact/M2cPxH2upvpanywnUm6ZWF (private to the user; local copy: `docs/infra/aws-architecture.html`)
> Prices checked 17–19 Dec 2026.
> **Change 19 Dec 2026 (from the features thread, `docs/product/`):** preview = 1–5 seller-chosen stops, hidden stops show day + city only; demo-only sample guides never in cached pages; commission 20% (break-even updated); V1 adds a share-image Lambda and a views beacon, both €0.
> **Change 20 Dec 2026 (from the payments & legal thread, `docs/payments-legal/`):** the **API now goes through CloudFront** (`samepins.com/api/*`, never cached) so it receives `CloudFront-Viewer-Country` for EU-only purchases; the public `api.` address is gone and the server only accepts CloudFront. No cost change.
> **Change 20 Dec 2026 (from the backend thread, `docs/backend/`):** all `/photos/*` signed except `blur.webp`; filter query params in the listings cache key; API pods expose ports 3000/3001/9464 and roll with `maxSurge: 0`; API role may delete photos; two Stripe Connect webhook endpoints (live + test). No cost change.
> **Change 20 Dec 2026 from the frontend thread (`docs/frontend/`):** photo bucket CORS for browser uploads; photo Lambda makes a ≥ 1600 px `screen` size and an `og.jpg` link-preview cover; map glyphs/sprites self-hosted; exact filter allowlist for the listings cache key. No cost change.
> **Change 19 Dec 2026 (from the tech-stack thread, `docs/tech-stack/`):** public pages are server-rendered by a `web` pod and cached by CloudFront (second origin). No cost change; RAM estimate now ~1.5–1.7 GB. Sign-in library = Better Auth; HEIC handled in the browser.

**In one paragraph:** one EC2 t4g.small (Graviton) in eu-west-1 runs k3s with the Node/Express API (× 2), a small `web` pod that server-renders public pages (React Router ~~v7~~ → v8 on Express, `tech-stack/overview.md`), and PostgreSQL + PostGIS on its own protected EBS disk. CloudFront sits in front of everything, and the server only accepts CloudFront: it passes API calls (`/api/*`, never cached) to the node, caches the server-rendered public pages and serves React's JS/CSS, photos and map tiles from S3. Two Lambdas (photo cleaning, map tiles from a self-hosted Protomaps world map; a third for share images comes in V1) and an SQS queue do the event-driven work. Terraform (split states, CI-only applies) builds AWS; GitHub Actions (OIDC) + Flux (GitOps) deploy. Grafana Cloud/Sentry monitor it. **≈ €20/month incl. VAT with a 1-year Savings Plan (exactly at the budget), €0 while free credits last.** No ALB yet; a pre-built Terraform `ha` module turns one on for demos and for Stage 3.

## Monthly cost (USD, eu-west-1, from Jan 2027)

| Item | $/month |
|---|---|
| EC2 t4g.small on-demand ($0.0184/h) — ~$9.40 with 1-yr Savings Plan | 13.43 |
| Public IPv4 / Elastic IP ($0.005/h) | 3.65 |
| EBS gp3: 15 GB system + 10 GB database | 2.20 |
| S3 + EBS snapshots | ~1.00 |
| World map file: ~~110 GB~~ → 140.7 GB in S3 One Zone-IA ($0.01/GB in Ireland, checked 31 Dec 2026) | ~~about 1.10~~ → 1.31 |
| Route 53 hosted zone | 0.50 |
| ECR, SES, SSM, Lambdas (photos, map tiles) + SQS | ~0.20 |
| CloudFront, data out (~~100 GB free~~ → pay-as-you-go, always free: 10M requests + 1 TB a month), Budgets, CloudWatch basic | 0 |
| **Subtotal** | **22.29** |
| + 20% French VAT (individual, no VAT number) | 26.75 |
| **On-demand, incl. VAT + Namecheap domain (~€1)** | **≈ €24** |
| **With 1-yr Savings Plan, incl. VAT + domain** ($21.91 incl. VAT) | **≈ €20** ✅ exactly at the limit |

- First ~6 months: €0 (credits). Buy the Savings Plan only after upgrading to paid and once stable.
- t4g.small free trial ends 31 Dec 2026, so costs above use normal pricing.
- EUR at ~€0.88/$.

## Scaling path

| Stage | Trigger | Changes | ~€/month (incl. VAT) | Break-even* |
|---|---|---|---|---|
| 0 Launch | now | Setup in `decisions-platform.md` + `decisions-app.md` | ~20 | ~13 sales |
| 1 Traction | RAM > 80% / slow at peaks | t4g.medium, or a 2nd node; spread API replicas across nodes | 30–40 | ~22 sales |
| 2 Paying customers | data loss would hurt users | Copy data into RDS single-AZ once (dump/restore, short maintenance); PITR; Secrets Manager rotation; app only changes `DATABASE_URL` | 50–70 | ~38 sales |
| 3 Always on | downtime costs money | Switch `ha` module on permanently: ALB, multi-AZ nodes (EKS or 3 × k3s), private subnets + NAT, RDS Multi-AZ | 250–300 | ~170 sales |

\*At €8/guide and 20% commission = €1.60/sale, before payment fees (~~who pays Stripe's fee: payments thread~~ → the seller pays Stripe's fees, `docs/payments-legal/`).

What makes scaling cheap: data kept apart from servers (protected DB disk + separate Terraform data project), stateless API and `web` pod (each can get more replicas or move to its own node / behind the Stage 3 ALB on its own; CloudFront reaches `web` by hostname, so replacing the server changes nothing in CloudFront; browsers only know `samepins.com`, so moving the API or `web` anywhere = changing CloudFront's origin), media + site on S3/CloudFront, single DB connection string, standard k8s + Helm, GitOps, Terraform modules (incl. the pre-built `ha` module).
