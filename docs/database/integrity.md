# Database: integrity, deletion and retention, anti-copy checks

## Integrity rules: who enforces what

| Rule | Database | Service (tested) |
|---|---|---|
| Pin on every stop | NOT NULL | |
| 1–5 preview stops, never 18+ | max 5 + 18+ rule | at least 1 |
| ≤ 10 photos per stop | PK on position 1–10 | |
| ≥ 5 own photos, ≤ 150 per guide, ≤ 50 own photos per saved trip, ≤ 10 for demo | | ✔ |
| Only the seller's own photos in a guide | composite FK | and only `ready` ones |
| Texts not too long | CHECK | the same limits, `GUIDE_LIMITS` |
| Only the owner changes a draft | the app can't change whose guide it is | ✔ (404) |
| Only a draft changes | trigger; the app can't change a version's state. It could still add a version that is already live, or delete one nobody bought | ✔ (409) |
| Frozen versions never change | trigger | |
| One draft / one current version | partial unique | |
| Price €5–50 whole euros | CHECK | |
| Money sums, buyer ≠ seller, frozen money | CHECK + grants | |
| No double purchase | partial unique | |
| Demo ↔ real never mix | composite FKs + CHECK livemode | |
| One review per buyer per guide | unique + composite FK | review only when paid |
| Report targets exactly one thing; anonymous reporter gives name + email | CHECK | rate limits, bot check |
| Stripe onboarding done, 18+ seller, 15+ account, EU buyer, age confirmed for 18+ guides | | ✔ |
| Webhook processed once | PK on event id | |

## Deletion and retention

| Event | What happens |
|---|---|
| User deletes their account | One transaction: `auth.session/account/verification` rows deleted; `auth.user` email → `deleted+<id>@invalid`, name and image cleared; profile handle → `deleted_<8 chars>` (old one reserved in `handle_history`), name → "Former traveller", bio/avatar/social/birth date/country cleared, `deleted_at` set; guides → `unpublished` (`account_deleted`); saved trips deleted and the user's own photos erased. Kept: purchases (both sides), versions buyers own with the seller's photos, reviews (shown as "Former traveller"), reports and decisions. S3 deletions run as a pg-boss job |
| GDPR request about one photo | Photo erased (tombstone) |
| Moderator removes a guide | `removed`: off sale, buyers keep access |
| Guide taken down as illegal | `taken_down`: no access for anyone, buyers refunded (refund rows + Stripe), saved trips deleted, its photos erased, buyers emailed |
| Full refund / lost chargeback | Access removed, saved trip deleted |
| Seller deletes a guide | Hard delete if never sold (`RESTRICT` on purchases decides); otherwise only unpublish |
| Demo account expires | `purge_expired_demo_accounts()` (`SECURITY DEFINER`, ~~nightly~~ **hourly**): deletes demo purchases, then demo users → everything cascades; S3 cleanup job |

| Data | Kept |
|---|---|
| Purchases, refunds, disputes, consent, legal texts, receipt rows in `email_log` | 10 years (accounting), then purged |
| Moderation decisions, reports, audit log | 3 years (decided 20 Dec 2026; lawyer confirms ⚖️) |
| Other `email_log` rows | 2 years |
| Stripe event payloads | 90 days |
| Reporter IP HMAC | 30 days |
| Photo GPS suggestion | 24 hours at most (deleted after 22 to 23, 2 Jan 2027) |
| Abandoned uploads, expired checkouts | 1 day / 30 days |
| Photos that could not be read | 1 day (2 Jan 2027) |
| Guide photos that no guide shows | 7 days |
| Sessions, verification codes, password-reset tokens | until expiry |
| Accounts whose email was never verified | 7 days (21 Dec 2026) |
| pg-boss completed jobs | 7 days |

## Search and anti-copy checks

**Filters** (F05), all on `public_guides`:
- country: `countries @> ARRAY['JP']` (GIN)
- style: `styles && $styles` (GIN)
- length: `length_days BETWEEN …`
- budget band: `budget_eur_cents` range (under €300, €300–600, €600–1,000, €1,000–2,000, over €2,000)
- season: `travel_month = ANY($months)` (the UI maps a season to months)
- sort: `published_at`, `rating_avg`, `price_cents` (B-trees), keyset pagination on `(sort key, id)`

**Photo hash (blocks publishing; runs during publish, in milliseconds).** For each photo of the version:
```sql
SELECT id, owner_id FROM photos
WHERE status = 'ready' AND purpose = 'guide' AND owner_id <> $seller
  AND (phash_q1 = $q1 OR phash_q2 = $q2 OR phash_q3 = $q3 OR phash_q4 = $q4)
  AND bit_count((phash # $hash)::bit(64)) <= 3;
```
Pigeonhole rule: two hashes that differ in ≤ 3 bits share at least one exact 16-bit part, so the four indexes find every candidate. No extension needed (works on RDS). If real data needs a looser threshold, split into 8 × 8-bit parts (≤ 7 bits).

**Flags** (pg-boss job after publish and after each edit; never block):
- **Text:** `similarity()` of title + summary against other sellers' current versions that share a country; per stop, `notes % $notes` through the trigram index. Flag if a large share of stops have similar notes in one guide (starting values, tuned with data).
- **No camera EXIF:** share of the version's photos with `has_camera_exif = false`.
- **Route copy** (only adds weight to one of the two above): for each version the seller **bought**, the share of the seller's stops with `ST_DWithin(mine.location, theirs.location, 50)` (GiST), and the same day order (compared in the service). More than ~60% → route signal.
