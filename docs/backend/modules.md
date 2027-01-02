# Backend: module map

## Module map

```
apps/api/src/
  app.ts                 composition root: builds the Express app from config + adapters (no listen)
  server.ts              entry point: loads the config, calls start.ts, stops on SIGTERM/SIGINT
  start.ts               starts listeners (3000, 3001, 9464), SQS consumer, pg-boss; graceful shutdown
                         (built 22 Dec 2026: 3000 + 9464; pg-boss 30 Dec 2026; 3001 and SQS join with their features)
  cli.ts                 CronJob entry: `node dist/cli.js <job-name>`
  shared/                errors + problem handler, contract helper (implement/validate), client-ip,
                         auth guards, logger, config (Zod env), db + tx helper, pagination, rate limit
  integrations/          stripe/ s3/ sqs/ email/ (SES) cloudfront/ photon/ ecb/ turnstile/ pwned-passwords/
                         each = interface + real adapter (+ in-memory fake in packages/test-utils)
  modules/<name>/        <name>.routes.ts → <name>.service.ts → <name>.repository.ts,
                         *.job.ts / *.consumer.ts ~~/ *.cron.ts~~, index.ts (the only public file)
  jobs/                  runners only: ~~SQS loop, pg-boss registration,~~ the CronJobs that `cli.ts` knows
packages/shared/src/
  contracts/<module>.ts  route contracts (Zod)
  schemas/               shared Zod objects (guide, stop, money, problem, photo-ready message…)
  constants/             EU countries, categories, styles, limits, error codes
  money/                 computeSaleSplit() and rounding: used by API checkout and web dashboard
packages/emails/         React Email templates + email preview server
packages/i18n/           locale files (en/es/it/fr) shared by web and emails
packages/error-tracking/ what may go to Sentry, and how often: used by the API and web
```

A folder with more than ~12 files is split into subfolders, each with its own `index.ts` (e.g. `guides/editor`, `guides/publishing`).

| Level | Module | Responsibility | May call |
|---|---|---|---|
| 0 | `shared`, `integrations` | Kernel and external adapters | — |
| 1 | `audit` | Append-only `audit_log` writer | 0 |
| 1 | `legal` | Current `legal_texts` per kind/locale; consent checks | 0 |
| 1 | `fx` | ECB rates, conversion to EUR; ~~nightly fetch~~ → fetch on weekdays at 17:00 | 0 |
| 1 | `profiles` | Profile, handles + `handle_history`, birth date, country, suspension state | 0, audit |
| 1 | `photos` | Presigned uploads, photo-ready consumer, status, signed URLs, erasure, orphan cleanup | 0, audit |
| 1 | `places` | Place search proxy (Photon → Amazon Location fallback, not built), in-memory cache. Built (2 Jan 2027): Photon gets the text, the language and a rough area (about 10 km), nothing about who asks. It has no Spanish or Italian names: those searches get the English ones |
| 2 | `auth` | Better Auth instance, hooks (profile creation, consent, suspension), `requireUser/Role` guards | 1 |
| 2 | `notifications` | `enqueue()` into `email_log` + pg-boss, rendering, SES send | 1 |
| 2 | `sellers` | Seller account, Stripe onboarding/status, dashboard, yearly summary, Trusted badge job | 1, notifications |
| 2 | `decisions` | `moderation_decisions` + statement-of-reasons emails (automated and manual) | 1, notifications |
| 3 | `guides/editor` | Guides, drafts (copy-on-write), days, stops, stop photos, preview stops, price | ≤ 2 |
| 3 | `guides/publishing` | Requirements, photo-hash block, publish transaction, flag checks job, invalidation job | ≤ 2, editor |
| 3 | `guides/content` | A version's days, stops, facts and photos as the API shows them, for the preview and the reader (1 Jan 2027) | ≤ 2 |
| 3 | `guides/preview` | Public preview projection (hidden stops = day + city, city-level areas), "see as visitor" | ≤ 2, content |
| 3 | `guides/catalog` | Home, countries, filtered lists (`public_guides`), sitemap data | ≤ 2 |
| 4 | `purchases` | Access rule, library, reader (bought version), access log (with disputes, step 7.4; decided 1 Jan 2027), state changes. Since 31 Dec 2026: the rows, their state changes and the signed notes on a payment; since 1 Jan 2027 `purchases/library`: the library, the reader and the access rule (`findReadable`) | ≤ 3 |
| 4 | `checkout` | Eligibility, money split, pending purchase, Checkout Session, viewer state | ≤ 3, purchases |
| 4 | `saved-trips` | Snapshot copy, editing, own photos (≤ 50) | ≤ 3, purchases |
| 4 | `reviews` | Create/edit review, rating counters | ≤ 3, purchases |
| 4 | `reports` | In-app reports, DSA notices without an account, receipts to reporters | ≤ 3 |
| 5 | `payments` | Admin refunds, takedown refunds, disputes + evidence | ≤ 4 |
| 6 | `moderation` | Admin queue, moderator/admin actions (coordinates guides, reviews, sellers, profiles, payments) | ≤ 5 |
| 6 | `webhooks` | Stripe event verification, `stripe_events`, dispatch to services | ≤ 5 |
| 6 | `account-deletion` | Anonymise-not-delete flow across modules | ≤ 5 |
| 6 | `demo` | Demo account creation (sample data), purge | ≤ 5 |
| — | `health` | Probes, public `/api/health` | 0 |

Rules: a module never imports another module's repository; cross-module writes that must be atomic take a `tx` argument from the caller (`shared/db.withTx`). No duplicated knowledge: money split, EU list, limits and enums live once in `packages/shared`. The editor and saved trips have **separate** repositories on purpose (different tables, rules and reasons to change); only pure ordering helpers are shared.
