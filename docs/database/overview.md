# Database design: summary for the hub

> **Status: FINAL. Agreed with the user on 20 Dec 2026.**
> **Updated 20 Dec 2026 from the backend thread (`docs/backend/`):** `email_log.user_id` nullable + `report_id` (emails to DSA reporters without an account).
> Fits `docs/infra/`, `docs/tech-stack/`, `docs/product/` and `docs/payments-legal/`.
> **Budget:** €0 extra. Everything runs in the existing PostgreSQL pod on the 2 GB node.
> Schema shown as SQL-like tables for reading; the real source will be the Drizzle schema in `packages/db` (package built 22 Dec 2026; tables arrive with the features that need them).

## In one paragraph

PostgreSQL 18 + PostGIS ~~3.6~~ 3.7 runs in k3s with a **512 MiB memory limit**. A guide is a stable identity (`guides`) with **immutable versions** (`guide_versions` → days → stops → photos): editing a live guide edits a draft copy, publishing freezes it, and each **purchase points to the exact version bought** with its money frozen in integer cents. **Saved trips are separate tables** with no publish path, and a guide can only contain **photos owned by its seller** (composite foreign key), so a buyer can't republish a seller's photos even through a bug. **Users are anonymised, never deleted** (except demo accounts), so purchases, buyers' access and moderation records stay valid. **Demo data is fenced by composite foreign keys** (a demo account can't buy a real guide) and deleted ~~nightly~~ **hourly** by one function. IDs are **UUIDv7**, timestamps `timestamptz` in UTC, fixed lists are `text` + CHECK. Search uses GIN/B-tree indexes on a public view; anti-copy checks use a **split perceptual hash index**, `pg_trgm` and PostGIS `ST_DWithin`. Migrations follow **expand → migrate → contract** so 2 API replicas roll without downtime; tests use **Testcontainers with a template database**.

## Decisions

| Area | Decision | Why |
|---|---|---|
| Engine | **PostgreSQL 18 + PostGIS ~~3.6~~ 3.7** (own arm64 image, `database/operations.md` "Memory and config"), extensions `postgis`, `pg_trgm`, `pg_stat_statements` | All available on RDS, so the Stage 2 move only changes `DATABASE_URL`; PG 18 has native `uuidv7()` |
| Guide content | **Immutable versions.** Draft → published → superseded. Purchases reference a version | Buyers keep what they paid for; edits re-run checks on a clear unit; the later "seller updates" subscription = "show the latest version" |
| Saved trips | **Own tables** (`saved_trips`, `saved_trip_days`, `saved_trip_stops`, `saved_trip_stop_photos`), no status column | Publishing only exists for `guide_versions`, so a saved trip has no path to publishing |
| Photo ownership | Guide stops can only reference photos **owned by the guide's seller** (composite FK `(photo_id, seller_id) → photos(id, owner_id)`) | Structural copy protection at DB level, on top of the hash check |
| Account deletion | **Anonymise** (personal data wiped, sign-in removed, row kept). Hard delete only for demo accounts | Purchases are kept 10 years (tax); buyers keep bought guides and seller photos; FKs stay valid |
| Reviews of deleted accounts | **Kept**, shown as "Former traveller" (user decision) | Ratings and the Trusted badge stay stable |
| Handles | **Changeable at most once every 30 days**; old handles redirect and stay reserved (`handle_history`) (user decision) | TikTok "link in bio" links never break and can't be taken over |
| Full refund or illegal takedown | **Access removed and the buyer's saved trip deleted** (with an email); partial refund keeps access (user decision) | The buyer gets the money back, so the contract is undone; for illegal content, keeping copies would keep distributing it |
| Demo isolation | `is_demo` on profiles, guides, purchases, tied by **composite FKs**; ~~nightly~~ **hourly** `purge_expired_demo_accounts()` | The DB itself refuses demo ↔ real purchases; deletion is one call |
| Money | **Integer cents**; guide prices EUR only; stop prices and budgets in their own currency's minor unit + a EUR figure; purchase money columns **frozen by column-level grants** | No float rounding; a guide's later price/content change never touches old purchases |
| IDs | **UUIDv7** everywhere (`DEFAULT uuidv7()`), plus a short `code` on guides for links; `bigint` identity for `audit_log` | One key type; safe to show (no sales-count leaks); generated before insert (S3 paths); time-ordered, so B-tree friendly |
| Time | `timestamptz` everywhere, server timezone UTC; trips as month + year; birth date `date`; tax periods computed in `Europe/Paris` | No time-zone bugs; the trip has no exact dates |
| Fixed lists | **`text` + CHECK**, generated from the same TypeScript constant as the Zod enum in `packages/shared` | One source of truth; easy to change in a migration (Postgres enums can't drop values) |
| UI translations | **Not in the DB.** The DB stores codes (ISO 3166 countries, ISO 4217 currencies, `en/es/it/fr`); labels come from locale files and `Intl.DisplayNames` | The DB stays language-free; only legal wording is stored (`legal_texts`), because it is evidence |
| Soft vs hard delete | **No generic `deleted_at`.** Each table gets the state it needs (guide status, `hidden_at`, `erased_at`, anonymised users); hard delete for drafts, unsold guides, demo data, sessions, expired checkouts | Clear rules, simpler queries |
| Delete rules | Data that belongs to one user only (sessions, drafts, photos, saved trips) → `CASCADE`; shared or legal records (purchases, reviews, reports, decisions) → `RESTRICT` | A real account can't be wiped by mistake; demo cleanup deletes in order |
| Schemas | `auth` (Better Auth), `app` (ours), `pgboss` (pg-boss), `rate_limit` (one `UNLOGGED` table, `counters`: `key` (an HMAC, never an email or IP address), `hits`, `resets_at`) | Clear ownership; grants per schema |
| DB roles | `rti_owner` (owns objects, runs migrations), `rti_app` (API + jobs: DML only, no `DELETE` on legal tables, `UPDATE` only on some purchase columns), `rti_backup` (`pg_read_all_data`) | Least privilege; same roles work on RDS |
| Driver | **node-postgres (`pg`)** for Drizzle and pg-boss | One driver, one pool type |
| Read model | Listing fields are **copied from the current version onto `guides`** at publish; public lists use the **`public_guides` view** | Fast filters without joins; demo or unlisted guides can't leak into lists |

## ER diagram

```mermaid
erDiagram
    AUTH_USER ||--|| PROFILE : "has"
    AUTH_USER ||--o{ AUTH_SESSION : "signs in"
    AUTH_USER ||--o{ AUTH_ACCOUNT : "Google / email"
    PROFILE ||--o| SELLER_ACCOUNT : "can sell"
    PROFILE ||--o{ HANDLE_HISTORY : "old handles"
    PROFILE ||--o{ PHOTO : "owns"
    PROFILE ||--o{ GUIDE : "sells"
    GUIDE ||--o{ GUIDE_VERSION : "has"
    GUIDE ||--o| GUIDE_VERSION : "current"
    GUIDE_VERSION ||--o{ GUIDE_DAY : "has"
    GUIDE_DAY ||--o{ GUIDE_STOP : "has"
    GUIDE_STOP ||--o{ GUIDE_STOP_PHOTO : "shows"
    PHOTO ||--o{ GUIDE_STOP_PHOTO : "used in"
    PROFILE ||--o{ PURCHASE : "buys"
    GUIDE ||--o{ PURCHASE : "sold as"
    GUIDE_VERSION ||--o{ PURCHASE : "frozen copy"
    LEGAL_TEXT ||--o{ PURCHASE : "consent wording"
    PURCHASE ||--o{ REFUND : "refunded by"
    PURCHASE ||--o{ DISPUTE : "charged back"
    PURCHASE ||--o| REVIEW : "reviewed"
    PURCHASE ||--o| SAVED_TRIP : "copied to"
    SAVED_TRIP ||--o{ SAVED_TRIP_DAY : "has"
    SAVED_TRIP_DAY ||--o{ SAVED_TRIP_STOP : "has"
    SAVED_TRIP_STOP ||--o{ SAVED_TRIP_STOP_PHOTO : "shows"
    PHOTO ||--o{ SAVED_TRIP_STOP_PHOTO : "used in"
    PROFILE |o--o{ REPORT : "reports (optional)"
    REPORT }o--o| GUIDE : "about"
    REPORT }o--o| REVIEW : "about"
    GUIDE_VERSION ||--o{ AUTO_FLAG : "flagged"
    MODERATION_DECISION ||--o{ REPORT : "resolves"
    MODERATION_DECISION ||--o{ AUTO_FLAG : "resolves"
    MODERATION_DECISION ||--o{ REFUND : "orders"
    PROFILE ||--o{ MODERATION_DECISION : "affected by"
    PROFILE ||--o{ EMAIL_LOG : "receives"
```

Not drawn (no or few relations): `legal_texts` (also referenced by profiles and seller accounts), `vat_rates`, `exchange_rates`, `stripe_events`, `audit_log` (no FKs on purpose, so it survives anything), pg-boss and rate-limit tables.
