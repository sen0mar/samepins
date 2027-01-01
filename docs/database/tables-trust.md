# Database: tables, trust and safety, running tables

> Column conventions for every `app` table (ids, timestamps, country/currency/locale checks): top of `tables-people-photos.md`.

### Trust and safety

**`reviews`**: `purchase_id` UNIQUE, `author_id`, `guide_id`; FK `(purchase_id, author_id, guide_id)` → purchases `(id, buyer_id, guide_id)` `RESTRICT` → **only the buyer, once per guide** (sellers can't buy their own guide, so they can't review it); `rating smallint CHECK 1–5`; `body text` ≤ 2,000; `hidden_at`, `hidden_decision_id`. Index `(guide_id, created_at DESC) WHERE hidden_at IS NULL`. The service only allows reviews on paid purchases.

**`reports`**: humans, with or without an account.

| Column | Type | Rules |
|---|---|---|
| reporter_id | uuid | FK → profiles `RESTRICT`; NULL for the DSA form without an account |
| reporter_name, reporter_email | text | CHECK `reporter_id IS NOT NULL OR (reporter_name IS NOT NULL AND reporter_email IS NOT NULL)` |
| channel | text NOT NULL | CHECK in (in_app, dsa_notice) |
| guide_id, review_id, target_user_id | uuid | FKs; CHECK `num_nonnulls(guide_id, review_id, target_user_id) = 1` |
| reason | text NOT NULL | CHECK in (copied, wrong_info, offensive, spam, should_be_adult, illegal, other) |
| explanation, content_url | text | |
| good_faith_confirmed | boolean | DSA notice statement |
| reporter_ip_hmac | bytea | abuse investigation only; nulled after 30 days |
| status | text NOT NULL DEFAULT 'open' | CHECK in (open, resolved) |
| decision_id | uuid | FK → moderation_decisions |
| receipt_sent_at, resolved_at | timestamptz | DSA: confirm receipt, tell the reporter |

Index `(created_at) WHERE status = 'open'`. Rate limits live in the rate-limit store, not here.

**`auto_flags`**: automatic signals. `guide_id`, `version_id` FK `CASCADE`, `kind CHECK in (text_similarity, no_camera_exif, route_copy)`, `score numeric`, `related_guide_id`, `related_photo_id`, `details jsonb`, `status`, `decision_id`. UNIQUE `NULLS NOT DISTINCT (version_id, kind, related_guide_id)` (no duplicate flags on re-runs).

**`admin_queue`** (view): open reports UNION open auto_flags, newest first.

**`moderation_decisions`**: every decision, and the statement of reasons sent for it.

| Column | Type | Rules |
|---|---|---|
| automated | boolean NOT NULL | |
| moderator_id | uuid | FK → profiles `RESTRICT`; CHECK `automated = (moderator_id IS NULL)` |
| action | text NOT NULL | CHECK in (dismiss, block_publish, flag_for_review, hide_review, add_adult_flag, remove_guide, take_down_guide, grant_badge, remove_badge, suspend_user, unsuspend_user, refund) |
| affected_user_id | uuid NOT NULL | FK → profiles `RESTRICT`; receives the statement |
| guide_id, version_id, review_id, purchase_id | uuid | what was decided on |
| ground | text | CHECK in (illegal_content, terms); required for restrictive actions |
| terms_clause | text | the rule broken |
| facts | text NOT NULL | facts and circumstances (DSA Art. 17) |
| template_key, locale | text | how the statement was rendered |
| notified_at | timestamptz | statement sent |

Indexes `(affected_user_id, created_at)`; `(action, created_at)` (Trusted badge: no removal in 90 days).

**`seller_trust_inputs`** (view): per seller → identity verified, account age, distinct paying buyers, review count and average, last moderator removal. The nightly job reads it, grants the badge to unlocked sellers who pass all five rules, and writes each change to the audit log.

**`audit_log`**: append-only. `id bigint GENERATED ALWAYS AS IDENTITY PK`, `at timestamptz`, `actor_id uuid` (no FK, so it survives deletions), `actor_kind CHECK in (user, moderator, admin, system, stripe)`, `action text`, `entity_type text`, `entity_id uuid`, `data jsonb` (ids and changed fields, no personal data), `request_id text`. Indexes `(entity_type, entity_id)`, `(actor_id, at)`. `rti_app` has `INSERT` and `SELECT` only. It also records **guide opens by buyers** (at most one entry per purchase per day), used as dispute evidence: built with disputes, step 7.4, because it also needs a new version of the privacy policy (decided 1 Jan 2027).

### Running tables

**`email_log`**: `user_id` FK → profiles `CASCADE`, **nullable** (emails to DSA reporters without an account), `report_id` FK → reports (nullable; CHECK ~~`user_id` or `report_id` set~~ `num_nonnulls(user_id, report_id) = 1`: exactly one is set), `template`, `locale`, `dedupe_key text UNIQUE` (e.g. `receipt:<purchase_id>`), `status CHECK in (queued, sent, failed, suppressed)`, `ses_message_id`, `purchase_id`, `decision_id`, `sent_at`. No address or body stored (re-rendered from data if needed). The receipt row is the proof that the withdrawal-waiver confirmation was sent. Demo accounts get `suppressed`. In-app notifications (V1) get their own table then. Created 31 Dec 2026 (`0008_purchases`) for the receipt only: `user_id` is still required, and `report_id` and `decision_id` join with their tables.

**pg-boss** (`pgboss` schema): queues for emails, publish checks, S3 deletions, takedown refunds. Pool `max: 2` per API pod; completed jobs deleted after 7 days.

**Rate limits** (`rate_limit` schema for express-rate-limit, and Better Auth's rate-limit table): set `UNLOGGED` (no WAL, lost on crash, which is fine); excluded from backups.
