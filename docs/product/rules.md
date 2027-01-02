# Product: rules

## Product rules

### Guide content
- **Guide:** title, cover photo, country or countries, summary, month and year travelled, length in days, travel style tags (up to 3 from a fixed list: city, nature, beach, adventure, food, culture, nightlife, road_trip, backpacking, solo, couple, friends, family), general tips. The guide's language is the seller's.
- **Trip budget (required):** an approximate amount **per person for the whole trip, flights not included**. It is not precise, just an average. Shown as "≈ €1,200 per person, flights not included (≈ €130/day)". A **budget tips** text explains how to spend less or more.
- **Stops:** day, name, **pin (mandatory)**, category (sleep, eat, see, do, transport, other), notes, photos, **optional price** (encouraged), **"18+ place" tick box** (see **18+ guides**).
- **Budget filter ranges** (per person, flights not included): under €300, €300–600, €600–1,000, €1,000–2,000, over €2,000. Cards also show ≈ €/day. A per-day filter (under €50, €50–100, €100–200, over €200) comes in V1.

### Text limits
Decided 2 Jan 2027: every text of a guide has a maximum length. The numbers: `GUIDE_LIMITS` in `packages/shared/src/constants/guides.ts`. The API and the database both check them. The same list holds technical limits nobody should ever meet (stops a day, the length of a city's name, the highest amount), chosen while building the editor.

### Photo limits
| Limit | Value |
|---|---|
| Upload size | 20 MB per photo (architecture) |
| Per stop | 10 |
| Per guide | 150 (minimum 5 to publish) |
| Buyer's own photos per saved trip | 50 |
| Demo account | 10 |

Storage is ~0.5 MB per photo after processing, so 1,000 full guides ≈ 75 GB ≈ €1.50/month. This grows with sellers (and sales) and is not a fixed cost.

### 18+ guides
- The seller ticks **"18+ place"** on any stop that isn't suitable for kids (a bar, a club and so on). The guide then automatically shows an **18+ badge** in listings and on its page.
- 18+ stops **can't be chosen as preview stops**, so previews are always safe for everyone.
- **Buying** an 18+ guide requires the buyer to have **confirmed their age once** (birth date, self-declared), in settings or **inline in the buy sheet**. ID verification is out of scope (it costs money).
- Moderators can add the flag if a seller forgot, and "should be 18+" is a report reason.
- 18+ means "not for kids", not "anything goes": illegal content stays banned by the terms.
- **Ages:** **15+ to have an account** and **18+ to sell** (also enforced by Stripe's identity check). A self-declared birth date is enough for 18+ guides.
- **Currency:** budget and prices are entered in the currency paid and shown with an approximate EUR amount (European Central Bank daily rates, fetched by a CronJob, €0), plus a "prices from <month year>" label. Allowed currencies: EUR + the ~30 ECB currencies; a trip paid in any other currency is entered in EUR or USD.
- **No road lines** between stops; transport is described in text.

### Publish requirements
- A pin on every stop.
- At least **5 of the seller's own photos**.
- A trip budget.
- **1 to 5 preview stops** chosen.
- A price, a cover and a title.
- Stripe onboarding finished.

### Publishing and authenticity (no manual approval)
- **Instant:** a guide goes live as soon as the seller publishes it. **There is no pre-publication approval.**
- **Blocks publishing:** a photo whose perceptual hash matches (exactly or nearly) another seller's photo. The seller sees a clear reason.
- **Flags only (the guide stays live, an admin queue item is created):**
  - `pg_trgm` text similarity with another guide
  - photos with no camera EXIF
  - **route copy:** a strong pin match **combined with** one of the two signals above
- **Pin rule:** pins **never block** and **never flag on their own**, because many travellers visit the same places.
  - A single pin or a few pins never count.
  - Pins are only compared with guides the seller **bought**, never with every seller.
  - A "strong pin match" means more than ~60% of the seller's stops are within ~50 m of stops in **one** bought guide, in roughly the same day order.
  - If the photos are the seller's own (they pass the photo check), a similar route is treated as a real trip.
- **Structural protection:** a saved copy is a separate type with **no publish path** (enforced in the data model).
- **Re-checks:** edits to a live guide re-run the checks.

### Trusted seller badge
Shown on the seller profile and on guide cards. A nightly CronJob grants it when **all** of these are true:

| Rule | Why |
|---|---|
| Stripe identity check done | A real, verified person |
| Account at least 30 days old | Stops throwaway accounts |
| At least 10 sales from different buyers | Real demand |
| Average rating ≥ 4.0 from at least 5 reviews | Buyers are happy |
| No guide removed by a moderator in the last 90 days | Clean record |

- **Reports and automatic flags never remove the badge.** Only a moderator can, by hand. A removed badge stays removed until a moderator gives it back, so the nightly job does not re-grant it.
- Moderators can also grant it by hand. The founder's account starts as Trusted.

### Preview
- **Chosen stops (1–5, picked by the seller):** everything is shown, including name, notes, price, exact pin and all photos.
- **Other stops:** only **day and city** are shown (e.g. "Day 4 · Kyoto · 3 stops"), with their photos **blurred**. Name, notes, price and exact pin stay hidden. Blurring is done **on the server** (blurred photo copies made by the photo Lambda; the API never sends hidden details), as decided in the architecture.
- **Always visible:** title, cover, summary, length, trip budget, travel style, season, price, seller + badge, rating and reviews.
- **Tips are paid only:** budget tips and general tips are hidden; the preview just says "Budget tips included".
- **Map:** exact pins for the chosen stops, a city-level area for the rest.
- **18+ stops** can't be preview stops.
- **"Online only"** is shown on the preview (and again at checkout): guides are read online, with no offline access.
- **No fixed marketing copy** is decided here; wording is for design/UX.

### Pricing and money
- **Price:** set by the seller, in **whole euros from €5 to €50**, shown with VAT included. A price change applies to new buyers only.
- **Commission:** **20% of the price without VAT**, taken as Stripe's application fee; **15%** on sales that come through the seller's own referral link (V1). At €8 we keep **€1.60**, or **€1.33 once VAT applies**.
- **Stripe fees:** paid by the **seller**; we pay no per-seller monthly fee, so our cut is positive on every sale (details in `docs/payments-legal/`).
- **Payouts:** automatic and daily on Stripe's standard schedule once the card payment clears. **No monthly or minimum-balance batching** (rejected by the user). Instant Payouts are optional, at the seller's cost (~1%, min €0.50).
- **Refunds: "All sales are final, except if a guide isn't as described".**
  - **Disclosed everywhere:** on the guide page next to the price, as a **required checkbox at checkout** (which also waives the EU 14-day right to cancel for digital content), in the receipt email and in the terms.
  - **No buyer-facing refund request** or refund button.
  - **Admin-only refund action** for legal cases (e.g. a guide that isn't as described): it refunds from the seller's balance and also returns our application fee.
- **Disputes (chargebacks):** evidence (checkbox consent, receipt, access log) is pre-filled automatically, the seller is emailed, and it's **auto-submitted 2 days before Stripe's deadline**.
- **Removed guides:** taken off sale; buyers **keep access**, since they paid. Guides removed as **illegal** (e.g. stolen photos) are taken down for everyone and **their buyers are refunded**.
- **Rules at checkout:**
  - sign-in is required before buying
  - buyers give their **country of residence**; buying is **EU only** at launch. Previews stay visible worldwide, and "Buy" is blocked outside the EU using the CloudFront viewer country plus the declared country
  - 18+ guides require the buyer's age to be confirmed (in settings or inline in the buy sheet)
  - a guide can't be bought twice, and sellers can't buy their own guides
  - "Online only" is shown again
  - the "All sales are final, except if a guide isn't as described" checkbox is required
- **Business model:** sales commission covers costs; **long-term income = subscriptions** (Later).
