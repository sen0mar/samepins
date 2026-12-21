# Backend: hand-overs to other docs (history)

## Changes for other docs (to apply in the hub)

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

- **Database:**
  - `email_log.user_id` becomes **nullable**, plus a new `report_id` column (FK → reports) and CHECK `num_nonnulls(user_id, report_id) = 1`, so DSA reporters without an account get their receipt and outcome emails.
  - No other schema change: the guide-access log uses `audit_log` (at most one entry per purchase per day).
- **Architecture:**
  - The API IAM role also needs **`s3:DeleteObject` on `photos/*` and `incoming/*`** (account deletion, erasure, demo purge, orphans).
  - CloudFront: `/photos/*` behaviour with a **trusted key group** (signed URLs), and a more specific **public `/photos/*/blur.webp`** behaviour before it. The signing private key goes in SSM.
  - CloudFront **results/country pages: include an allowlist of filter query parameters in the cache key**. With "path only", every filtered list would show the same cached page.
  - k8s: API ports 3001 (internal, NetworkPolicy `web` → API only) and 9464 (metrics/probes); API Deployment `maxSurge: 0`.
  - Stripe: two Connect webhook endpoints (live and test).
- **Tech stack:** add `packages/emails` (React Email templates) and `packages/i18n` (locale files shared by web and emails, replacing `apps/web/app/locales`); route contracts live in `packages/shared/src/contracts`.
- **Features:** sign-up shows a required "I'm 15 or older and accept the Terms" checkbox; dispute evidence is auto-submitted 2 days before the deadline unless the seller does it; the birth date is set once (support changes it); the demo is purged hourly (was "nightly").
