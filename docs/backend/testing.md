# Backend: testing

## Testing

| Layer | Tools | What | Rules |
|---|---|---|---|
| Unit | Vitest | Pure rules: `computeSaleSplit`, eligibility, publish checklist, preview projection, route match, cursor encoding, IP parsing | No DB, no I/O |
| Repository and schema | Vitest + Testcontainers (PostGIS, template DB per test file, connects as `rti_app`) | Queries, DB rules failing as expected, `public_guides` view, grants | Builders from `packages/test-utils` |
| API | Supertest on `createApp(deps)` + Testcontainers + **in-memory fakes** (Stripe gateway, mailer, object storage, CDN, queue clock, leaked-password check: the Have I Been Pwned call goes through a small interface so tests never reach the network; 21 Dec 2026) | Every endpoint: happy path, validation, **every role** (401/403/404), problem format, response matches contract | Session helper creates a real Better Auth session |
| Webhooks | Supertest + real signed payloads (`stripe.webhooks.generateTestHeaderString`, fixtures captured with the Stripe CLI) | Idempotency (same event twice), unknown purchase rebuilt from metadata, rollback on error | |
| Adapters | Vitest + **MSW** | The real Stripe, SES, S3, SQS, CloudFront, Photon, ECB adapters send the right HTTP calls and map errors | No real network |
| Jobs | Vitest + Testcontainers | Each pg-boss handler and CronJob service called directly; retry safety | |
| Contract | CI | OpenAPI regenerated and diffed; web client typechecks against the contracts | |
| E2E | Playwright on Docker Compose | Sign up, publish, buy, read: **fake Stripe gateway on PRs**, **real Stripe test mode nightly** | `infra/ci-cd.md` "The browser journey" |

**Local stack:** `pnpm dev` + Docker Compose: PostGIS, **MinIO** (S3), **ElasticMQ** (SQS), Stripe CLI `stripe listen --forward-connect-to localhost:3000/api/webhooks/stripe/test`, emails printed to the console (or a local SMTP viewer).

**Photos on the laptop** (built 2 Jan 2027): with the three photo lines of `.env.example` filled in, `pnpm dev` also starts `lambdas/photo/src/local/main.ts`. It makes the bucket and the queue, looks for new files in `incoming/` twice a second (~~MinIO's bucket notification~~: that needs MinIO to reach a program on the laptop) and cleans them with the Lambda's real code. The web app's dev server shows the cleaned photos straight from MinIO. Without those lines, sending a photo answers 503 and the rest works.
