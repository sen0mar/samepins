# Backend: photos, async work, emails

## Photos and async work

**Upload (F11):**
- `POST /photos/uploads` checks the user's quota (demo ≤ 10 total; hourly limit), inserts `photos` (`uploading`) and returns a **presigned POST** with conditions: key = `incoming/<photoId>`, `content-length-range` 1 B–20 MB, `Content-Type` ~~in JPEG/PNG/WebP~~ → exactly the one asked for, 5-minute expiry. Built 2 Jan 2027 (`apps/api/src/modules/photos`).
- The photo Lambda processes it and sends the `PhotoReady` message (`packages/shared/src/schemas/photo-ready.ts`; `blurData` = tiny inline blur placeholder, stored in `photos.blur_data`). S3 may announce a file twice, and a form can be sent again within its 5 minutes. So the Lambda never replaces a file: the first cleaned `screen.webp` wins, and a different picture under the same id is thrown away.
- The **SQS consumer** (long polling, 20 s, both pods) validates the message, updates the photo **only if it is still `uploading`** (repeats are harmless), stores the GPS suggestion and deletes the message. An unknown id (draft deleted, demo purged) → S3 delete job, message acknowledged. Bad messages go to the DLQ after 3 tries. The log names the photo, never the message: it may hold a position.
- The browser polls `GET /photos?ids=` every 2 s while processing. The GPS suggestion is shown to the owner only ("Use photo location") and cleared once used or after 24 h. The API never returns an older one, and `housekeeping` deletes it after 22 to 23 hours, so the promised 24 hold even when one run fails.
- Per-stop (10), per-guide (150, ≥ 5 to publish) and per-saved-trip (50) limits are checked when photos are attached and at publish.

**Publish (F14/F15):**
1. Requirements (pins, ≥ 5 own ready photos, ≤ 150, budget, 1–5 preview stops, price, cover, title, `length_days` = days, seller complete, 18+, not suspended).
2. **Photo-hash check** (DB doc query, milliseconds) for every photo of the version. A match **blocks**: 422 `PHOTO_MATCHES_OTHER_SELLER` listing the seller's own matching photos (never the other seller's), plus an **automated decision** `block_publish` and its statement of reasons (one per draft version).
3. One transaction: draft → `published`, previous → `superseded`, copied fields onto `guides`, `is_adult`, audit entry; jobs enqueued: `publish.checks`, `cdn.invalidate`.
4. `publish.checks` (never blocks): text similarity, missing camera EXIF, route match (only adds weight to one of the other two). Each new flag → `auto_flags` + automated decision `flag_for_review` + statement of reasons.
5. `cdn.invalidate`: guide paths (`/g/<code>*`, `/es/g/<code>*`, `/it/…`, `/fr/…`) + the seller's profile paths, deduplicated over 1 minute; removals and takedowns skip the wait.

**pg-boss queues** (pool `max: 2` per pod; retries with backoff; completed jobs deleted after 7 days, `auth.send-email` within about 2 minutes, because its job can hold a code or a reset link, 30 Dec 2026). Their tables and the queues are created and upgraded by the migration step as `rti_owner` (`packages/db/src/queues.ts`); the app role only reads and writes rows, so pg-boss's own statistics and index rebuilds stay off in the pods:

| Queue | Started by | Retries |
|---|---|---|
| `email.send` | `notifications.enqueue` | 5, exponential |
| ~~`auth.send-otp`~~ → `auth.send-email` (verification code, reset link, "password changed", "sign-up attempt on your account"; 21 Dec 2026) | Better Auth hook | 3 |
| `publish.checks` | publish | 3 |
| `cdn.invalidate` | publish, unpublish, removal, takedown, handle change | 5 |
| `refund.execute` | admin refund | 5 |
| `takedown.refund-all` | takedown | 3 |
| `dispute.prefill-evidence`, `dispute.auto-submit` | dispute webhook (auto-submit delayed to deadline − 2 days) | 5 |
| `s3.delete-objects` | account deletion, erasure, unknown photos, demo purge | 5 |

**CronJobs** (API image, `node dist/cli.js <job>`, `timeZone: Europe/Paris`, `concurrencyPolicy: Forbid`, `backoffLimit: 2`, `activeDeadlineSeconds`, staggered; failures alert through kube-state-metrics, from step 8.3 on). Since 2 Jan 2027: `deploy/charts/samepins/templates/cronjobs.yaml`, with their times and memory in its `values.yaml`; the work is in `apps/api/src/jobs/`. None starts with another one or with the backup, because the server has little memory left. Photos of another use than guides are never "unused" there: whoever builds avatars or saved trips adds how to see that one is used (`modules/photos/clean-up.repository.ts`):

| CronJob | When | Does |
|---|---|---|
| `housekeeping` | hourly | `purge_expired_demo_accounts()` + S3 cleanup; expired sessions, codes and reset tokens; accounts never verified after 7 days (21 Dec 2026); GPS suggestions > 24 h; abandoned uploads > 1 day; pending checkouts past expiry. **Built (2 Jan 2027, step 4.2): only its photo parts**, at :40: GPS suggestions > 22 h, uploads that never arrived and photos that could not be read > 1 day, guide photos no guide shows > 7 days (moved here from `nightly`), at most 500 photos a run, their files through `s3.delete-objects`. The rest: step 8.3 |
| `nightly` | 03:00 | Trusted badge (`seller_trust_inputs`, skips locked sellers, audit entries); unsold superseded versions; ~~orphan photos (unused, > 7 days);~~ → `housekeeping`; retention purges (Stripe events 90 d, IP HMAC 30 d, `email_log` 2 y, expired checkouts 30 d…); **VAT-threshold watch** (yearly turnover vs €10,000 / €37,500; emails the admin at 80%) |
| `fx-rates` | weekdays 17:00 | ECB daily rates → `exchange_rates` (upsert). Built (2 Jan 2027). A day without new rates changes nothing |
| `seller-yearly-summary` | 10 January 09:00 | Art. 242 bis summary email to every seller with sales last year (dedupe key per seller + year); also on the dashboard |
| `backup` | nightly (architecture) | `pg_dump` → S3 |

**Anti-copy summary:** photo hash match → **block**; text similarity, missing EXIF → **flag**; route match → **flag only together with one of those**; pins alone → never. Re-run on every re-publish.

## Emails

- **Templates:** React Email in `packages/emails`, strings from `packages/i18n` (`emails` namespace) in **EN/ES/IT/FR**; legal wording (waiver) is inserted verbatim from `legal_texts`. A preview server shows every template in every language.
- **MVP templates:** ~~sign-in code~~ → email verification code, password reset link, "your password was changed", "someone tried to sign up with your address" (21 Dec 2026; auth emails skip `email_log`, like the old sign-in codes); purchase receipt (VAT or "TVA non applicable, art. 293 B du CGI", "sold on behalf of", waiver confirmation, "All sales are final, except if a guide isn't as described"); "you made a sale" (with the tax and social-obligations line + links); statement of reasons (one template, variants per action, says when the decision was automated and how to contest); refund issued; saved trip deleted (full refund / takedown); DSA notice receipt and outcome (to reporters, with or without an account); dispute opened (to seller); yearly seller summary; VAT-threshold warning (admin).
- **Built so far** (31 Dec 2026, `modules/notifications/logged-emails.ts`): `sendLoggedEmails` for the purchase receipt, on the queue `email.send`. It works as described below, with `purchase_id` as its data; `report_id` and `decision_id` join with their steps. The receipt comes from the platform's operator (`packages/shared` `OPERATOR`) and, until the launch, says "Test purchase: no real money"; **the SIREN and the address must be added before real money** (step 9.6).
- **Sending:** `notifications.enqueue({ template, recipient: { userId } | { reportId }, dedupeKey, data, tx })` inserts `email_log` (`queued`) `ON CONFLICT (dedupe_key) DO NOTHING` and, only if inserted, the `email.send` job in the same transaction. The worker reloads the row (skips if not `queued`), **suppresses demo and deleted recipients**, reads the address and locale at send time (never stored in the log), renders, sends with SES v2 (configuration set for bounce metrics) and stores `ses_message_id`. Delivery is at-least-once: a crash between SES and the status update can send a rare duplicate.
- **From:** `no-reply@samepins.com`, `Reply-To` = the contact address (DSA contact point).
