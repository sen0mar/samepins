# Product: hand-overs to other threads (history)

## Handed to other threads

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

### Payments / legal
> Answered on 20 Dec 2026 in `docs/payments-legal/`; the outcomes are applied in the other `docs/product/` files.
- **Stripe model:** confirm the "Stripe handles pricing" model: account type, charge type (direct vs destination), no per-seller monthly fee, daily automatic payouts, Instant Payouts for EU sellers.
- **VAT:** who is the supplier (EU "deemed supplier" rule for platforms), OSS registration, prices shown with VAT included, and whether the 20% commission is calculated on the price excluding VAT.
- **No-refund policy:**
  - confirm that "all sales are final" with the checkout checkbox + receipt confirmation is enough to waive the EU 14-day right to cancel digital content
  - what we still owe for content that isn't as described (EU Digital Content Directive)
  - wording on the guide page, the checkout checkbox, the receipt and the terms
- **Manual refunds** (Stripe dashboard) for legal cases and chargebacks: who pays the dispute fees, and how money is taken back from a seller who was already paid out.
- **Ages:** minimum age in the terms (15, 16 or 18), and whether a self-declared birth date is enough for 18+ guides.
- **Illegal content takedown:** what happens to buyers' access and saved copies.
- **EU rules for marketplaces:**
  - **DSA:** notice-and-action for reports, a statement of reasons on removals, and seller traceability (verifying who sellers are)
  - **DAC7:** reporting sellers' income to the tax authorities
- **Terms and policies:**
  - terms of service and seller agreement (own content and photos warranty, licence to the platform, photos kept after account deletion)
  - privacy policy and cookie banner
- **Other:**
  - running the demo on Stripe test mode inside the production app
  - referral-link (15%) and promo-code mechanics: who funds the discount
  - future subscriptions (Stripe Billing)

### Design / UX
- Mobile-first preview page as the TikTok landing, and the seller profile as a "link in bio" page. All marketing wording is open; nothing is fixed.
- Showing hidden stops (day + city, blurred photo gallery) and preview-stop selection in the editor.
- Guide editor UX: days and stops, pin placement, photo upload with GPS suggestion and processing state, budget fields.
- Trusted badge and 18+ badge design, the demo banner and "Sample" labels.
- Where and how "All sales are final, except if a guide isn't as described" and "Online only" are shown (guide page, checkout, receipt), clearly but without scaring buyers.
- Filter UI and budget ranges, guide cards, empty states at launch.
- Map style; share-image template (V1). *(Share-image template not designed yet: V1 work.)*

### Backend
- **Data model:**
  - guide, day, stop, photo, purchase, saved trip (no publish path), review, report
  - moderation actions (audit log)
  - Trusted status, including a "removed by moderator" lock
  - "18+ place" on stops (guide-level 18+ derived from it), user birth date / age confirmation
  - demo-only visibility for sample guides and demo-made content
- **Preview API:** sends hidden stops as day + city only, with blurred photo variants; full content only to buyers (signed URLs).
- **Publish pipeline:** blocking photo-hash check; flags from `pg_trgm` and missing EXIF; PostGIS route match (more than ~60% of stops within ~50 m of one bought guide, same day order) only adds to another signal, never on its own; re-run on edit. Enforce photo limits (10 per stop, 150 per guide, 50 per saved trip, 10 for demo).
- **Scheduled jobs (CronJobs):** nightly Trusted badge, ECB exchange rates on weekdays, **hourly** demo cleanup.
- **Stripe:** webhooks for purchases; admin-only refund action (refunds from the seller's balance and returns our application fee); no buyer-facing refunds.
- **Cache:** CloudFront invalidation on publish, edit, unpublish and removal (removal must purge fast).
- **Checkout guards:** "All sales are final, except if a guide isn't as described" acceptance stored with the purchase; 18+ guides require a confirmed age; EU-only buying (declared country + CloudFront viewer country).
- **Moderation:** reports without an account (DSA notice form), statements of reasons for every decision including automatic ones.
- **Search:** filters and sort in Postgres; budget stored in the original currency + EUR.
- **Rules to enforce:**
  - a guide can't be bought twice, and sellers can't buy or review their own guides
  - reports are rate-limited
  - emails go out through pg-boss + SES in the user's language
