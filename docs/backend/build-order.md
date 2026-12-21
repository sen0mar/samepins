# Backend: implementation order

## Implementation order

1. **Walking skeleton:** `apps/api` with config, logger, error handler, contract helper + OpenAPI, `/api/health`; deployed on k3s behind CloudFront → Traefik; CI (lint, types, tests, jscpd, knip). Proves the whole path before any feature.
2. **First vertical slice, "buy a seeded guide"** (riskiest parts first: cookies through CloudFront, Connect, webhooks):
   1. ~~Email-code sign-in~~ → Email + password sign-in with verification code, reset link and change password (21 Dec 2026) + consent checkbox + profile (`/me`)
   2. Seller onboarding in test mode (`/seller`)
   3. Seeded published guide → `GET /public/guides/:code` + viewer state
   4. Checkout + webhook + `stripe_events` + receipt email
   5. Library + reader with signed photo URLs
3. Editor + photo uploads (SQS consumer) + publish (hash block, flags, invalidation).
4. Catalog, filters, seller profiles, SSR internal port, sitemap.
5. Saved trips, reviews.
6. Google sign-in (moved here 21 Dec 2026: admin routes accept only Google sessions), reports, DSA notices, moderation queue + actions, statements of reasons, admin refunds, disputes.
7. Demo mode, account deletion, ~~Google sign-in~~ (moved to step 6, 21 Dec 2026), CronJobs (housekeeping, nightly, fx, yearly summary).
8. Tracing, k6 load test, OWASP review before launch.
