# Features & scope: summary for the hub

> **Status: FINAL. Agreed with the user on 19 Dec 2026.**
> Fits the final architecture (`docs/infra/`) and tech stack (`docs/tech-stack/`).
> **Updated 20 Dec 2026** with the agreed payments & legal decisions (`docs/payments-legal/`): refund wording and admin refund action, reports without an account + statements of reasons, private/business sellers, buyer country + EU-only buying, "Online only" before purchase, ages 15+/18+, commission on the price without VAT.
> **Updated 20 Dec 2026 from the backend thread (`docs/backend/`):** required "15+ and accept the Terms" checkbox at sign-up, birth date set once, dispute evidence auto-submitted, demo accounts purged hourly.
> **Updated 20 Dec 2026 from the frontend thread (`docs/frontend/`):** the 15+ checkbox is shown on every sign-in; age confirmation can also be done inline in the buy sheet (still set once).
> **Budget check:** no MVP or V1 feature adds a fixed monthly cost. Everything runs on what is already paid for: Postgres for search and checks, SES for emails, CronJobs for nightly work, Lambdas within the free tier. Stripe charges per sale only.

## In one paragraph

Anyone can browse and preview guides. Buying needs an account (~~Google or email code~~ → email + password, or Google; 21 Dec 2026). One account can both buy and sell. Sellers publish **instantly**, with no manual approval. Automatic authenticity checks either **block** publishing (a photo copied from another seller) or **flag** the guide for the admin queue while it stays live. Trust comes from a **"Trusted seller" badge**, earned automatically and removed only by a moderator. The preview shows the stops the seller picks **in full**; the other stops show only day + city, with **blurred photos**. Prices are whole euros from **€5 to €50**, and the platform keeps **20%** (15% on sales from the seller's own link, V1). **"All sales are final, except if a guide isn't as described"** is shown everywhere. There's no buyer refund request, only an admin-only refund action for legal cases. Buying is **EU only** at launch (previews are visible worldwide), and guides are **online only**. Ages: 15+ for an account, 18+ to sell. Guides with **18+ places** need a one-time age confirmation before purchase. Sellers are paid automatically by Stripe as soon as the money clears, with no monthly batching. Long-term income comes from **subscriptions**, which come later.

## Roles

| Role | Can do |
|---|---|
| **Visitor** (no account) | Browse, filter, open previews, share links, read seller profiles, report illegal content (DSA notice form) |
| **Buyer** (signed in) | Everything a visitor can do, plus: buy guides, read them with the full map, save an editable private copy, review, report |
| **Seller** (same account as buyer, 18+) | Declare private person or business, finish Stripe onboarding, create, publish, edit and unpublish guides, see sales and earnings, get paid. Can earn the **Trusted** badge |
| **Admin / moderator** (the user at launch) | Admin queue (automatic flags + reports), remove guides, add a missing 18+ flag, hide reviews, give or remove the Trusted badge, suspend users, refund a purchase (legal cases only). Every action goes into an audit log and sends a statement of reasons |
| **Recruiter (demo)** | "Try the demo" creates a temporary 24 h account (see **Demo mode**) |

### Demo mode
- It's the **same site**. A demo account also sees a few **sample guides**, labelled "Sample", that only demo accounts can see.
- **Real guides:** preview only, like a visitor. Buying them is blocked ("Demo accounts can't buy real guides"), so **no real seller's content is ever given away**.
- **Sample guides:** the full flow works with Stripe **test mode** (fake card 4242…). The demo can buy, read, save a copy, create and "publish" its own guide (visible only to itself), and see sample sales stats.
- No emails, limited uploads, rate-limited creation (plus the bot check). An **hourly** CronJob deletes expired demo accounts and everything they made.

## Main journeys

1. **Discover:** home or a TikTok link → results with filters (country, length, budget, travel style, season) → guide preview.
2. **Preview and buy:**
   - **Preview:** the preview page is mobile-first and is also the TikTok landing page. The seller's chosen stops (1–5) are shown in full; the other stops show day + city only, with blurred photos.
   - **Buy:** "Buy" (EU buyers only; "Online only" shown on the preview and at checkout) → sign in if needed, with country of residence (18+ guides: age confirmed once, in settings or inline in the buy sheet) → tick "All sales are final, except if a guide isn't as described" → Stripe Checkout (hosted) → back on the full guide, plus a receipt email.
3. **Read and save:** My library → guide with day tabs, stop list linked to map pins, full photos, "Open in Google Maps" per stop → "Save to my trips" makes an editable private copy (a snapshot, online only, never publishable).
4. **Create and publish:**
   - **Set up:** "Start selling" → declare private person or business → Stripe onboarding (18+).
   - **Editor:** days → stops (mandatory pin, photos, optional price), trip budget + budget tips, preview stops, price.
   - **Publish:** automatic checks run → the guide is live at once (or blocked with a reason).
5. **Get paid:** a sale appears in the seller's balance immediately. Stripe pays out to the bank automatically, daily, once the card payment clears. Instant Payouts are optional, at the seller's cost.
6. **Trust and safety:**
   - **Reviews:** buyers review, from 1 to 5 stars.
   - **Reports:** signed-in users can report anything; anyone, **even without an account**, can report illegal content through the DSA notice form. Reports and automatic flags go to the same admin queue.
   - **Statements of reasons:** every moderation decision, including automatic ones (e.g. a blocked publish), tells the affected user what was decided and why.
   - **Moderator decisions:** dismiss, hide a review, add the 18+ flag, remove a guide from sale (its buyers keep access; guides removed as **illegal** are taken down and their buyers refunded), remove the badge, suspend, refund a purchase (legal cases only).
7. **Seller profile and stats:** `/@handle` public page (also the seller's TikTok "link in bio") + dashboard with sales, earnings and a link to the Stripe dashboard.
8. **Notifications:** transactional emails only at MVP (list in F24).
