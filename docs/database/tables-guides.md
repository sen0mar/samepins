# Database: tables, guides

> Column conventions for every `app` table (ids, timestamps, country/currency/locale checks): top of `tables-people-photos.md`.

### Guides

> **Built (31 Dec 2026, step 3.5, migrations 0006 and 0007):** the six tables with what the guide page and its sample guide need. **Since 2 Jan 2027 (step 4.2, migrations 0012 and 0013):** `fx_rate_date`, `place_ref`, the length limits of the texts (`../product/rules.md` "Text limits"), and the app's rights to write drafts. The rest comes with the step that uses it: on `guides` the reason for unpublishing, `adult_by_moderator`, the copied fields of cards and filters, ratings, sales and `first_published_at` / `removed_at`; the listing indexes and `public_guides`; the GiST and trigram indexes of the copy checks. ~~Until the editor exists (4.2) the app only has SELECT.~~ → The app may also add, change and delete, but not change whose guide it is, a version's `state`, or which version a day or a stop belongs to; publishing (4.4) adds the rights it needs. That only the owner does this, and only to a draft, is checked by the service.

**`guides`**: the stable identity of a guide plus the copied fields that cards and filters need.

| Column | Type | Rules |
|---|---|---|
| code | text NOT NULL | UNIQUE; 10-char base58, random; links look like `/g/k3Xa9QpL/9-days-in-japan` (the slug part is cosmetic) |
| seller_id | uuid NOT NULL | |
| is_demo | boolean NOT NULL | FK `(seller_id, is_demo)` → profiles `(user_id, is_demo)` `CASCADE` |
| status | text NOT NULL DEFAULT 'draft' | CHECK in (draft, published, unpublished, removed, taken_down) |
| unpublished_reason | text | CHECK in (seller, account_deleted, suspended); set only when status = unpublished |
| current_version_id | uuid | FK `(current_version_id, id)` → guide_versions `(id, guide_id)`, so never another guide's version; `DEFERRABLE INITIALLY DEFERRED` (circular). CHECK `status = 'draft' OR current_version_id IS NOT NULL` |
| language | text NOT NULL | the seller's language (ISO 639-1) |
| price_cents | integer | CHECK `BETWEEN 500 AND 5000 AND price_cents % 100 = 0`; NOT NULL once published (CHECK). Lives here, not on versions: a price change isn't new content and applies to new buyers only |
| adult_by_moderator | boolean NOT NULL DEFAULT false | the moderator "add 18+" action |
| is_adult | boolean NOT NULL DEFAULT false | = any 18+ stop in the current version OR `adult_by_moderator`; set at publish and by the moderator action |
| title, cover_photo_id, countries `char(2)[]`, length_days, travel_month, travel_year, styles `text[]`, budget_eur_cents | copied from the current version at publish | NULL while never published |
| budget_per_day_eur_cents | integer GENERATED ALWAYS AS `(budget_eur_cents / length_days)` STORED | cards (≈ €/day), V1 per-day filter |
| rating_count, rating_sum | integer NOT NULL DEFAULT 0 | updated in the review transaction |
| rating_avg | numeric(3,2) GENERATED ALWAYS AS `(rating_sum::numeric / NULLIF(rating_count, 0))` STORED | |
| sales_count | integer NOT NULL DEFAULT 0 | updated when a purchase is paid (not yet: the app's role may not write `guides`; it comes with the dashboard, 4.5) (dashboard; V1 "N people stole this trip") |
| first_published_at, published_at, removed_at | timestamptz | |

Constraints: UNIQUE `(id, seller_id)`, UNIQUE `(id, is_demo)` (composite FK targets).

Indexes (all partial `WHERE status = 'published' AND NOT is_demo`, so only listed guides are indexed): GIN `(countries)`, GIN `(styles)`, `(published_at DESC)`, `(rating_avg DESC NULLS LAST)`, `(price_cents)`. Plus `(seller_id)` for the profile page and the dashboard. Length, budget and month are filtered on the rows the indexes return; at a few thousand guides that is a millisecond scan in memory. V1 free-text search adds a generated `tsvector` (`simple` config) with a GIN index.

**`public_guides`** (view): `SELECT … FROM guides WHERE status = 'published' AND NOT is_demo`. Home, country pages, results, sitemap and profiles read only this view, so demo and unlisted guides can't leak into cached pages. A repository test checks it.

**`guide_versions`**: the content; frozen once published.

| Column | Type | Rules |
|---|---|---|
| guide_id | uuid NOT NULL | FK → guides `CASCADE` |
| seller_id | uuid NOT NULL | FK `(guide_id, seller_id)` → guides `(id, seller_id)` |
| number | integer NOT NULL | UNIQUE `(guide_id, number)` |
| state | text NOT NULL DEFAULT 'draft' | CHECK in (draft, published, superseded) |
| title | text | 5–100 chars |
| summary, general_tips, budget_tips | text | length limits by CHECK |
| cover_photo_id | uuid | FK `(cover_photo_id, seller_id)` → photos `(id, owner_id)`, deferred like the one of `guide_stop_photos` |
| countries | char(2)[] | CHECK `cardinality BETWEEN 1 AND 10` |
| travel_month, travel_year | smallint | 1–12; 2000–2100 |
| length_days | smallint | 1–90; ~~must equal the number of days (publish service)~~ → the editor sets it to the number of days, each time one is added or deleted (2 Jan 2027) |
| styles | text[] | CHECK `cardinality <= 3 AND styles <@ ARRAY[…]` (~~list still open~~ → city, nature, beach, adventure, food, culture, nightlife, road_trip, backpacking, solo, couple, friends, family) |
| budget_amount_minor | bigint | > 0, per person, flights not included |
| budget_currency | char(3) | |
| budget_eur_cents | integer | computed at save with the ECB rate |
| fx_rate_date | date | the "prices from <month year>" label uses `travel_month/year` |
| published_at | timestamptz | |

Constraints:
- CHECK `state = 'draft' OR (title, summary, cover_photo_id, countries, travel_month, travel_year, length_days, budget_* all NOT NULL)`: drafts can be half-filled, frozen versions can't.
- Partial UNIQUE `(guide_id) WHERE state = 'draft'` (one draft per guide) and `(guide_id) WHERE state = 'published'` (one current version).
- UNIQUE `(id, seller_id)`, UNIQUE `(id, guide_id)` (composite FK targets).
- **Trigger `forbid_frozen_version_changes`** on `guide_versions`, `guide_days`, `guide_stops`, `guide_stop_photos`: rejects ~~UPDATE/DELETE~~ → any change, new days, stops and photos included, when the version's state isn't `draft`. The only allowed change is `published → superseded`, plus `CASCADE` deletes of unsold superseded versions by the cleanup job (purchases `RESTRICT` protects sold ones) and of a whole guide, with its seller for a demo account (31 Dec 2026).

**Edit flow:** first edit of a live guide copies the current version into a new `draft` (copy-on-write). Publishing runs the checks; on success the draft becomes `published`, the old version `superseded`, and `guides` gets the new current version and copied fields, all in one transaction. A nightly job deletes superseded versions that nobody bought.

**`guide_days`**: `version_id` FK → guide_versions `CASCADE`, `day_number smallint >= 1`, `title text`, `notes text`. UNIQUE `(version_id, day_number) DEFERRABLE INITIALLY DEFERRED` (reordering), UNIQUE `(id, version_id)`.

**`guide_stops`**

| Column | Type | Rules |
|---|---|---|
| version_id, seller_id | uuid NOT NULL | FK `(version_id, seller_id)` → guide_versions `(id, seller_id)` `CASCADE` |
| day_id | uuid NOT NULL | FK `(day_id, version_id)` → guide_days `(id, version_id)` `CASCADE` (a stop can't point to another version's day) |
| position | smallint NOT NULL | UNIQUE `(day_id, position) DEFERRABLE INITIALLY DEFERRED` |
| name | text NOT NULL | 1–120 chars |
| notes | text | |
| category | text NOT NULL | CHECK in (sleep, eat, see, do, transport, other) |
| location | geography(Point, 4326) **NOT NULL** | the mandatory pin |
| city | text NOT NULL | shown for hidden stops ("Day 4 · Kyoto") |
| country | char(2) NOT NULL | |
| place_ref | text | Photon / Amazon Location id, optional |
| price_amount_minor, price_currency | bigint, char(3) | optional; CHECK both NULL or both set; amount ≥ 0 |
| price_eur_cents | integer | approximate, computed at save |
| is_adult | boolean NOT NULL DEFAULT false | "18+ place" |
| preview_position | smallint | CHECK 1–5; UNIQUE `(version_id, preview_position)` → **at most 5 preview stops**; CHECK `NOT (is_adult AND preview_position IS NOT NULL)` → **an 18+ stop is never a preview stop** |

Constraints and indexes: UNIQUE `(id, seller_id)`; `(version_id)`; **GiST `(location)`** (route check); **GIN `(notes gin_trgm_ops)`** (text check). At least 1 preview stop is checked by the publish service.

The preview map's "city-level area" for hidden stops is computed by the API at read time (centroid of that day's hidden stops in a city, rounded to ~5 km); exact pins never leave the server.

**`guide_stop_photos`**: `stop_id`, `seller_id`, `photo_id`, `position smallint CHECK 1–10`. PK `(stop_id, position)` → **at most 10 photos per stop**; UNIQUE `(stop_id, photo_id)`; FK `(stop_id, seller_id)` → guide_stops `(id, seller_id)` `CASCADE`; FK `(photo_id, seller_id)` → photos `(id, owner_id)` ~~`RESTRICT`~~ → `DEFERRABLE INITIALLY DEFERRED`: a used photo still can't be deleted, but a demo account can go with its photos and guides in one transaction, which `RESTRICT` refused (31 Dec 2026) → **only the seller's own photos**. Index `(photo_id)`. ~~The 150-per-guide and 5-minimum rules are checked by the publish service.~~ → The editor checks the 150 per guide (2 Jan 2027), the publish service the minimum of 5.
