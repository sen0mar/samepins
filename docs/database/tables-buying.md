# Database: tables, buying and buyers' copies

> Column conventions for every `app` table (ids, timestamps, country/currency/locale checks): top of `tables-people-photos.md`.

### Buying

**`legal_texts`**: exact wording shown to users; rows are never updated (no `UPDATE` grant).

`kind text CHECK in (withdrawal_waiver, terms, seller_agreement, privacy)`, `version integer`, `locale`, `body text NOT NULL`, `published_at`. UNIQUE `(kind, version, locale)`. Seeded by migrations.

**`purchases`**: one row from checkout start; money frozen.

| Column | Type | Rules |
|---|---|---|
| buyer_id, is_demo | uuid, boolean NOT NULL | FK `(buyer_id, is_demo)` → profiles `(user_id, is_demo)` `RESTRICT` |
| guide_id | uuid NOT NULL | FK `(guide_id, is_demo)` → guides `(id, is_demo)` `RESTRICT` → **demo buys only demo, real buys only real** |
| seller_id | uuid NOT NULL | FK `(guide_id, seller_id)` → guides `(id, seller_id)`; CHECK `buyer_id <> seller_id` |
| guide_version_id | uuid NOT NULL | FK `(guide_version_id, guide_id)` → guide_versions `(id, guide_id)` `RESTRICT`: the frozen copy |
| status | text NOT NULL DEFAULT 'pending' | CHECK in (pending, paid, partially_refunded, refunded, charged_back, expired) |
| livemode | boolean NOT NULL | ~~CHECK `livemode = NOT is_demo` (demo = Stripe test mode)~~ → CHECK `NOT (is_demo AND livemode)`: a demo is never real money, but until launch a normal purchase is in test mode too (decided 30 Dec 2026) |
| currency | char(3) NOT NULL DEFAULT 'EUR' | CHECK = 'EUR' |
| price_cents | integer NOT NULL | 500–5000, VAT included |
| vat_country | char(2) NOT NULL | the buyer country used for VAT |
| vat_scheme | text NOT NULL | CHECK in (franchise_en_base, standard) (Phase 1 / Phase 2) |
| vat_rate_bp | integer NOT NULL | basis points (2000 = 20%), 0 under franchise; CHECK 0–3000 |
| vat_cents, net_cents | integer NOT NULL | CHECK `price_cents = net_cents + vat_cents` |
| commission_rate_bp | integer NOT NULL | 2000 (1500 via referral link, V1) |
| commission_cents | integer NOT NULL | 20% of `net_cents` |
| application_fee_cents | integer NOT NULL | CHECK `application_fee_cents = commission_cents + vat_cents` |
| declared_country | char(2) NOT NULL | evidence 1: country of residence |
| viewer_country | char(2) | evidence 2: `CloudFront-Viewer-Country` |
| card_country | char(2) | evidence 3: from Stripe, filled by the webhook |
| consent_text_id | uuid NOT NULL | FK → legal_texts (withdrawal waiver: wording version + language) |
| consent_at | timestamptz NOT NULL | when the box was ticked |
| stripe_account_id | text NOT NULL | the seller's connected account at the time of sale (refunds) |
| stripe_checkout_session_id | text NOT NULL | UNIQUE |
| stripe_payment_intent_id, stripe_charge_id | text | UNIQUE (payment intent) |
| refunded_cents | integer NOT NULL DEFAULT 0 | CHECK `<= price_cents` |
| paid_at, expires_at | timestamptz | |

Constraints and indexes:
- Partial UNIQUE ~~`(buyer_id, guide_id)`~~ → `(buyer_id, guide_id, livemode)` (31 Dec 2026: a test purchase must not stand in the way of a real one after the launch) `WHERE status IN ('pending', 'paid', 'partially_refunded')` → **a guide can't be bought twice** (a new checkout reuses or expires the pending one).
- UNIQUE `(id, buyer_id, guide_id)` (target for reviews and saved trips).
- `(buyer_id)` library; `(seller_id, paid_at)` dashboard and yearly seller summary; `(guide_id) WHERE status IN ('paid', 'partially_refunded')` refunds on takedown; `(expires_at) WHERE status = 'pending'`.
- **Frozen by grants:** `rti_app` may `UPDATE` only `status, card_country, stripe_payment_intent_id, stripe_charge_id, refunded_cents, paid_at, updated_at`, and has no `DELETE`. Expired checkouts are purged by a `SECURITY DEFINER` function after 30 days.

**Access rule** (one repository function): the buyer can read the bought version if the purchase is `paid` or `partially_refunded` and the guide isn't `taken_down`.

**`refunds`**: admin-only. `purchase_id` FK `RESTRICT`, `amount_cents > 0`, `application_fee_refunded_cents >= 0`, `reason CHECK in (not_as_described, illegal_takedown, other)`, `decision_id` NOT NULL FK → moderation_decisions, `stripe_refund_id` UNIQUE, `status CHECK in (pending, succeeded, failed)`. A full refund sets the purchase to `refunded` and deletes the buyer's saved trip (and their own photos in it), with an email.

**`disputes`**: `purchase_id` FK, `stripe_dispute_id` UNIQUE, `reason`, `amount_cents`, `status` (Stripe's values), `evidence_submitted_at`. A lost dispute sets the purchase to `charged_back` (access removed).

**`stripe_events`**: webhook idempotency. `id text PK` (Stripe `evt_…`), `account_id text`, `type`, `livemode`, `stripe_created_at`, `received_at`, `processed_at`, `payload jsonb` (empty for events about an account: they describe a person, 30 Dec 2026). The handler does `INSERT … ON CONFLICT DO NOTHING`; if the row is new it processes the event **in the same transaction** and enqueues follow-up jobs (emails) through pg-boss with the same transaction, so nothing is processed or sent twice. Rows deleted after 90 days (Stripe retries for 3 days).

**`vat_rates`**: `country char(2)`, `valid_from date`, `rate_bp integer CHECK 0–3000`, PK `(country, valid_from)`. The 27 EU standard rates, seeded and updated by migrations. The EU country list itself is a constant in `packages/shared`.

**`exchange_rates`**: `rate_date date`, `currency char(3)`, `per_eur numeric(18,6) CHECK > 0`, PK ~~`(rate_date, currency)`~~ → `(currency, rate_date)`, because we look for the newest rate of a currency. Filled by the ECB CronJob (~~nightly~~ **weekdays at 17:00**). Built (2 Jan 2027, migrations 0012 and 0013): the second one brings the rates of 31 Dec 2026, so the list is never empty. Saving uses the newest rate there is, however old; without any, the amount has no value in euros and is still saved.

### Buyers' copies

**`saved_trips`**: `owner_id`, `purchase_id` UNIQUE (one copy per purchase), FK `(purchase_id, owner_id)` → purchases `(id, buyer_id)` `CASCADE` (only the buyer owns the copy), `source_version_id` FK → guide_versions, `title`, `notes`. **No status, no price, no publish columns.**

**`saved_trip_days`**: like guide_days in `tables-guides.md` (`saved_trip_id` `CASCADE`, `day_number`, `title`, `notes`, deferrable unique order).

**`saved_trip_stops`**: like guide_stops in `tables-guides.md` minus preview/price rules: `location geography(Point, 4326)` **nullable** (stops the buyer adds may have no pin), `source_stop_id` FK → guide_stops `ON DELETE SET NULL`, `is_adult` copied. No trigger: everything is editable.

**`saved_trip_stop_photos`**: `stop_id` `CASCADE`, `photo_id` FK → photos `RESTRICT`, `position`. Photos are the seller's (referenced, never duplicated) or the buyer's own (`purpose = 'saved_trip'`, private). The 50-own-photos limit is checked by the service.
