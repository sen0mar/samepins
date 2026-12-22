# Database: open questions

## Open questions

- ~~**Business sellers at launch:** affects `seller_accounts.business_name` and self-billing (payments open question).~~ → **Decided 20 Dec 2026:** private individuals only at launch ⚖️; the schema stays as is for later.
- ~~**Fixed lists:** travel style tags (CHECK on `styles`), stop categories confirmed as sleep/eat/see/do/transport/other?~~ → **Decided 20 Dec 2026:** categories confirmed; styles: city, nature, beach, adventure, food, culture, nightlife, road_trip, backpacking, solo, couple, friends, family (max 3). *(Now in `database/tables-guides.md` and `product/rules.md` "Guide content".)*
- ~~**Allowed currencies:** the ~30 ECB currencies + EUR; trips in other currencies enter the budget in EUR or USD?~~ → **Decided 20 Dec 2026:** yes: EUR + the ~30 ECB currencies; other currencies are entered in EUR or USD. *(Now in `product/rules.md` "Currency"; DB CHECK in the conventions at the top of `database/tables-people-photos.md`.)*
- ~~**Retention** of moderation records and audit log: 3 years proposed ⚖️.~~ → **Decided 20 Dec 2026:** **3 years** ⚖️ (lawyer confirms).
- ~~**arm64 image:** check if `postgis/postgis:18-3.6` ships arm64; otherwise build our own from `postgres:18` + `postgresql-18-postgis-3` (apt.postgresql.org). *(Verify at setup.)*~~ → **Checked and decided 22 Dec 2026:** `postgis/postgis:18-3.6` is amd64 only. We build our own image from `postgres:18` + `postgresql-18-postgis-3`; apt.postgresql.org only ships PostGIS **3.7** for Postgres 18, so the engine is now PostGIS 3.7. See `database/operations.md` "Memory and config".
- **Better Auth:** check at coding time that UUID ids and a custom `auth` schema work with its Drizzle adapter; fallback = its default text ids in `public`. *(Verify while coding.)*
- **Thresholds:** photo-hash bits, trigram similarity, pin share: tune with real data. *(Tune after the first ~50 published guides or the first false flag.)*
- **Tighter backups** (WAL-G, ~5 min loss) if 24 h stops being acceptable before RDS. *(Stay with nightly dumps; revisit when sellers edit daily, or at Stage 2.)*
