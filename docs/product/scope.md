# Product: scope (MVP, V1, later, out of scope)

## Prioritised feature list

### MVP (launch with the user's own trips, selling open to everyone)
| ID | Feature |
|---|---|
| F01 | Sign up / sign in (~~Google + 6-digit email code~~ → email + password with email verification and reset, + Google; 21 Dec 2026) |
| F02 | Account settings + delete account |
| F03 | Demo mode |
| F04 | Home page + country pages |
| F05 | Results with filters (country, length, budget range, travel style, season) + sort |
| F06 | Guide preview page (mobile-first, TikTok landing) |
| F07 | Buy a guide (Stripe Checkout) |
| F08 | Read a bought guide with the map + "Open in Google Maps" |
| F09 | My library + editable private copy ("Save to my trips") |
| F10 | Become a seller (Stripe onboarding) |
| F11 | Guide editor: days, stops, pins, photos, prices |
| F12 | Trip budget + budget tips + currency conversion |
| F13 | Choose preview stops |
| F14 | Publish with requirements + automatic checks |
| F15 | Edit / unpublish a live guide |
| F16 | Seller dashboard (sales, earnings, Stripe link) |
| F17 | Seller profile `/@handle` |
| F18 | Trusted seller badge |
| F19 | Reviews and ratings |
| F20 | Reports |
| F21 | Admin queue + moderator actions + audit log |
| F22 | 18+ places + buyer age confirmation |
| F23 | Share previews (Open Graph tags) + sitemap + `hreflang` |
| F24 | Transactional emails |
| F25 | UI in EN / ES / IT / FR |
| F26 | "How it's built" page (for recruiters) |

### V1 (after launch)
- **Search and discovery:**
  - free-text search (city or place, Postgres full-text, €0)
  - per-day budget filter
  - wishlist
  - guide-language filter
  - "Trusted sellers only" filter
- **Growth:**
  - branded share image generated at publish time (Lambda → S3, €0)
  - schema.org structured data (Google star snippets)
  - "N people stole this trip" counter
  - **seller referral links (15% commission)**
  - promo codes (Stripe built-in)
- **Sellers:** reply to reviews; views and conversion stats (a small browser beacon, because CloudFront serves cached pages and the server never sees those visits).
- **Notifications:** new-review email, in-app notification bell.
- **Demo:** read-only moderator view with sample data.

### Later
- **Subscriptions** (Stripe Billing, no fixed cost):
  - **buyers:** offline access, seller updates to bought guides
  - **sellers:** advanced stats, lower commission, custom profile
- Machine translation of guides (pay per use, ~€1 per guide)
- Following sellers, bundles, gifting a guide, free guides
- Affiliate program for creators who aren't sellers
- Hotel and tour affiliate links on stops
- C2PA Content Credentials
- AI-assisted moderation (pay per use), paid moderators
- Mobile app (React Native, reusing `packages/*`)

### Out of scope
- Road lines and routing (for now)
- AI trip generation
- Bookings and reservations
- Buyer–seller chat
- PDF export (it would undercut the offline subscription)
- Screenshot blocking or DRM
- Non-EUR payments at launch
- **Manual approval before publishing**
- **Monthly or batched payouts**
- **Buyer-facing refunds** (refund button, refund requests); only the admin-only refund action exists
- ID-based age verification
- Blocking or flagging on pin overlap alone
- Removing the Trusted badge automatically on reports

### Cost flags
| Item | Cost | Choice |
|---|---|---|
| Search engine (OpenSearch) | ~€25+/month fixed | ❌ Use Postgres filters / full-text search instead (€0) |
| Share images rendered on the node | RAM on a tight 2 GB server | ❌ Generate once at publish in a Lambda (V1, €0) |
| Machine translation | Pay per use, ~€1 per guide | Later, no fixed cost |
| AI moderation | Pay per use | Later |
| Instant Payouts | ~1%, paid by the seller | Optional for sellers |
| Place search fallback (Amazon Location) | Pay per use | Already in the architecture |
