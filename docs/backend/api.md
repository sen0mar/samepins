# Backend: API

## API

### Conventions

- **Base path:** `/api/v1`. Better Auth: `/api/auth/*`. Stripe: `/api/webhooks/stripe/{live,test}`.
- **Auth column below:** **P** public · **I** also on the internal port 3001 for SSR · **U** signed-in user (demo allowed unless noted) · **S** owner of the resource · **Sel** has a seller account · **M** moderator · **A** admin · **T** Turnstile token required.
- **Body:** JSON only (`application/json`, 100 kB max); a request that changes data with another content type → 415.
- **Dates** ISO 8601 UTC; **money** integer cents + currency; **ids** UUIDv7; guides in URLs by `code`.
- **Request id:** `X-Amz-Cf-Id` from CloudFront (UUIDv7 if missing), returned as `X-Request-Id` and in every error.
- **Caching:** API responses send `Cache-Control: no-store` (CloudFront never caches `/api/*` anyway). Internal public reads send nothing; the `web` pod sets the page's `s-maxage`.
- **Schemas:** names below refer to Zod schemas in `packages/shared` (e.g. `GuidePreview`); the doc lists the main ones, the contracts are the full truth.

### Who calls what

| Caller | Path | Endpoints |
|---|---|---|
| SSR `web` pod | `http://api.<ns>.svc:3001/api/v1/public/*` (in cluster, no CloudFront, no rate limit). Until 3001 is built (~~with the first public read route~~ → with the first public read that has a rate limit; legal texts have none, 30 Dec 2026), web calls port 3000 and its NetworkPolicy allows that (`deploy/charts/samepins`); switch both then | Home, countries, results, guide preview, reviews, seller profile, handle redirects, sitemap, legal texts |
| Browser | `https://samepins.com/api/*` → CloudFront (`CachingDisabled`, adds `CloudFront-Viewer-Country/-Address`) → Traefik (~~secret header~~ → checks CloudFront's certificate, 25 Dec 2026) → port 3000 | Everything, including the same public reads for client-side navigation, and the personal parts of public pages (`/me`, `/guides/:code/viewer`) |
| Stripe | `samepins.com/api/webhooks/stripe/{live,test}` | Connect webhooks |
| Google | `samepins.com/api/auth/callback/google` | OAuth callback |

### Endpoints

**Auth (Better Auth, `/api/auth`)**. Built (30 Dec 2026): sign-up, both code routes, sign-in, sign-out, consent, the three password routes. Their exact shapes: `packages/shared/src/contracts/auth.ts`. Each **T** route takes the token as `captchaToken`, and those that only do something answer `{ status: 'ok' }`.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/v1/auth/signup-consent` | P | `{ termsTextId, ageConfirmed: true, locale }` → sets the signed consent cookie (1 h) |
| ~~POST~~ | ~~`/api/auth/email-otp/send-verification-otp`~~ | ~~P, T~~ | ~~Send a 6-digit code (type `sign-in`)~~ → replaced by the password rows below (21 Dec 2026, `auth.md` "Passwords") |
| ~~POST~~ | ~~`/api/auth/sign-in/email-otp`~~ | ~~P~~ | ~~`{ email, otp }` → session cookie (creates the user if new)~~ |
| POST | `/api/auth/sign-up/email` | P, T | `{ name, email, password }` → same 200 whether or not the email exists; sends the verification code |
| POST | `/api/auth/email-otp/send-verification-otp` | P, T | `{ email }` → resend the code (60 s apart) |
| POST | `/api/auth/email-otp/verify-email` | P | ~~`{ email, otp }`~~ → `{ email, code, password }` (30 Dec 2026, `auth.md` "Passwords") → email verified + session cookie |
| POST | `/api/auth/sign-in/email` | P, T | `{ email, password }` → session cookie; 401 one generic error; 403 `EMAIL_NOT_VERIFIED` (a new code is sent) |
| POST | `/api/auth/request-password-reset` | P, T | `{ email }` → always 200; the server builds the link itself (`auth.md` "Passwords") |
| POST | `/api/auth/reset-password` | P | `{ token, newPassword }` → 200; every session revoked; 400 `INVALID_RESET_LINK` for a wrong, used or expired link |
| POST | `/api/auth/change-password` | U, not demo | `{ currentPassword, newPassword }` ~~`, revokeOtherSessions: true`~~ (the server always ends the others, 30 Dec 2026) → 200 + a fresh session cookie; 400 `WRONG_PASSWORD` |
| POST | `/api/auth/sign-in/social` | P | `{ provider: 'google', callbackURL }` → redirect |
| GET | `/api/auth/callback/google` | P | OAuth callback |
| ~~GET~~ | ~~`/api/auth/get-session`~~ | ~~P~~ | ~~Current session or null~~ → not built: `/me` says who is signed in (30 Dec 2026) |
| POST | `/api/auth/sign-out` | ~~U~~ → P (30 Dec 2026: also ends a session that no longer counts) | End session |

**Me and profiles**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| GET | `/me` | U | → `Me` (profile, role, seller status, demo flags, age confirmed, residence country; built so far: `packages/shared/src/contracts/profiles.ts`) |
| GET | `/me/sign-in-methods` | U | → `{ password, google }`, true for each way to sign in the account has (30 Dec 2026, for `/account`; `packages/shared/src/contracts/auth.ts`) |
| PATCH | `/me` | U | `ProfilePatch` (name, bio, social, locale, residence country, avatar photo) → `Me` |
| PUT | `/me/handle` | U | `{ handle }` → `Me`; 409 `HANDLE_TAKEN`, 429-like `HANDLE_CHANGE_TOO_SOON` (30 days) |
| PUT | `/me/birth-date` | U, not demo (the refusal joins with demo accounts) | `{ birthDate }` → `Me`; **set once** (409 `BIRTH_DATE_SET` if already set; support changes it) |
| DELETE | `/me` | U, session < 10 min old | → 202; 403 `REAUTH_REQUIRED` otherwise |
| GET | `/public/sellers/:handle` | P, I | → `SellerProfile` (+ published guide cards; signed `og.jpg` cover URL for Open Graph tags) or `{ redirectTo }` for an old handle |

**Sellers**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| POST | `/seller` | U, 18+ | `{ sellerType, country, ~~businessName?,~~ agreementTextId, locale }` → `{ onboardingUrl }` (creates `seller_accounts` + Stripe account). `country` = where they live, one of `SELLER_COUNTRIES`, fixed once the Stripe account exists (31 Dec 2026); `locale` = the language to come back to; the business name joins with business sellers (30 Dec 2026). 403 `AGE_REQUIRED`, 422 `BUSINESS_NOT_AVAILABLE`, 409 `AGREEMENT_CHANGED` |
| POST | `/seller/onboarding-link` | Sel | `{ locale }` → `{ onboardingUrl }` (Account Links expire) |
| GET | `/seller` | ~~Sel~~ → U | → `SellerStatus` (refreshed from Stripe while not complete): `{ isTest, account }`, `account` null for who doesn't sell yet (30 Dec 2026) |
| GET | `/seller/dashboard` | Sel | → per guide: sales, gross, commission, earnings; `earnPerSaleEstimate` |
| GET | `/seller/yearly-summary?year=` | Sel | → art. 242 bis summary (gross sales, count, commission) |

**Guide editor** (any user can draft; publishing needs a complete seller account). Built (2 Jan 2027, step 4.2): every row below except `requirements`, `preview`, `publish`, `unpublish` and the deletion of a guide. The exact shapes: `packages/shared/src/contracts/editor/`.

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| GET | `/me/guides` | U | → `GuideSummary[]` (drafts and live) |
| POST | `/guides` | U | `{ title? }` → `GuideDraft` (guide + version 1 draft) |
| GET | `/guides/:id/editor` | S | → `GuideDraft` (the draft if any, else the live version read-only) |
| POST | `/guides/:id/draft` | S | → `GuideDraft` (copy-on-write from the live version; returns the existing draft if there is one) |
| DELETE | `/guides/:id/draft` | S | Discard the draft; a guide that was never published goes with it |
| PATCH | `/guides/:id/draft` | S | `GuideFieldsPatch` (title, summary, tips, countries, month/year, styles, budget, cover) → ~~`GuideDraft`~~ → `DraftFacts`, the same without its days: signing the links of 150 photos at every save would be slow (2 Jan 2027) |
| POST / PATCH / DELETE | `/guides/:id/draft/days[/:dayId]` | S | Day CRUD |
| PUT | `/guides/:id/draft/days/order` | S | `{ dayIds[] }`, every day once; 409 `DRAFT_CHANGED` if the draft has other days by now |
| POST / PATCH / DELETE | `/guides/:id/draft/days/:dayId/stops[/:stopId]` | S | Stop CRUD (`StopInput`: name, pin, city, country, category, notes, price, 18+); PATCH can move a stop (`dayId`, `position`) |
| PUT | `/guides/:id/draft/stops/:stopId/photos` | S | `{ photoIds[] }` (ordered, ≤ 10, own `ready` photos, else 409 `PHOTO_NOT_USABLE`) → `EditorStop` |
| PUT | `/guides/:id/draft/preview-stops` | S | `{ stopIds[] }` (~~1–5~~ → 0–5: a draft may have none yet, publishing asks for one; no 18+ stop, else 422 `ADULT_STOP_IN_PREVIEW`) |
| GET | `/guides/:id/draft/requirements` | S | → `PublishChecklist` (missing items) |
| GET | `/guides/:id/draft/preview` | S | → `GuidePreview` of the draft ("see as a visitor") |
| POST | `/guides/:id/publish` | S, Sel complete | → `GuideSummary`; 422 `PUBLISH_REQUIREMENTS` / `PHOTO_MATCHES_OTHER_SELLER` |
| POST | `/guides/:id/unpublish` | S | → `GuideSummary` |
| PUT | `/guides/:id/price` | S | `{ priceCents }` (500–5000, whole euros) → applies to new buyers |
| DELETE | `/guides/:id` | S | Hard delete if never sold; 409 `GUIDE_HAS_SALES` → unpublish instead |

Autosave sends PATCH requests (debounced in the browser). Last write wins at MVP. What a PATCH leaves out stays as it is; `null` empties a field. A change answers only what it changed, never the whole draft.

On every draft route: 404 for someone else's guide, 409 `NO_DRAFT` for a live guide without a draft (`POST /guides/:id/draft` first), 409 `GUIDE_FULL` over a limit (`product/rules.md` "Text limits", "Photo limits").

**Photos and places**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| POST, GET, DELETE | `/photos/uploads`, `/photos?ids=`, `/photos/:id` | U, then only the owner | Built (2 Jan 2027): `packages/shared/src/contracts/photos.ts`, limits in `apps/api/src/modules/photos/limits.ts`. Someone else's id is left out of the list, and 404 when deleted. 503 where no bucket is set up |
| GET | `/places/search?q=&lang=&near=` | U (rate-limited) | → `Place[]` (name, city, country, point, `placeRef`). Only when someone presses Search or Enter, never at each letter. 503 when the service behind it is down: the pin is then placed by hand (2 Jan 2027) |
| GET | `/fx/latest` | U | → latest ECB rates (editor shows "≈ €X") |

**Public catalog (P, I)**

| Method | Path | Request → Response |
|---|---|---|
| GET | `/public/home` | → recent + top-rated `GuideCard[]` |
| GET | `/public/countries` | → countries with guide counts |
| GET | `/public/guides?country=&styles=&lengthMin=&lengthMax=&budget=&months=&sort=&cursor=&limit=` | → `Page<GuideCard>` |
| GET | `/public/guides/:code` | → `GuidePreview` (chosen stops in full; hidden stops as day + city + number of stops + at most 3 blurred photos + city-level areas (the middle of that day's hidden stops in the city, rounded to ~5 km); blurred photos come as inline `blurData` placeholders, `blur.webp` URL as fallback; signed `og.jpg` cover URL for Open Graph tags; the budget tips only as "there are some"). Built 31 Dec 2026 without the rating (phase 6). Unknown, draft or **demo** guide → 404 (the page is cached for everybody); unpublished or removed → 410 `GUIDE_GONE` |
| POST | `/public/guides/:code/view` | (V1) views beacon: accepts requests without cookies (`credentials: 'omit'`), deduplicated by IP HMAC per day → 204 |
| GET | `/public/guides/:code/reviews?cursor=` | → `Page<Review>` |
| GET | `/public/sitemap` | → guide codes/slugs/updated, handles |
| GET | `/public/legal/:kind?locale=` | → current `LegalText` (terms, seller agreement, waiver, privacy) |

**Buying and reading**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| GET | `/guides/:code/viewer` | P or U | `?locale=` → `{ owned, isOwnGuide, canBuy, blockReason, waiverTextId, waiverText, isTest }` (31 Dec 2026). `blockReason` is the first that applies, null = none: `owned`, `own_guide`, `seller_unavailable`, `not_eu_location`, `suspended`, `sign_in`, `demo_real_guide`, `age_needed`, `not_eu_residence`, `residence_missing` (the last one: the buyer can send it with the checkout). `isTest`: no real money yet, the page says so |
| POST | `/checkout` | U, T on first purchase only if rate limit hit | `{ guideCode, waiverTextId, waiverAccepted: true, residenceCountry?, locale }` → `{ checkoutUrl }`. Refusals: 403 `CANNOT_BUY` (the reason in `detail`), 409 `WAIVER_CHANGED`, 409 `PAYMENT_IN_PROGRESS`; 10 / min per user |
| GET | `/purchases/:id` | buyer | → `{ id, status }` (the success page polls until `paid`); 404 for anybody else's |
| GET | `/library` | U | → bought guides, newest first, also those no longer on sale (built 1 Jan 2027); saved trips join with their step |
| GET | `/library/guides/:code` | buyer with access | → ~~`GuideFull`~~ `FullGuide` (bought version, 12 h signed photo URLs; built 1 Jan 2027). Anybody else, and an unpaid purchase: 404, so nobody learns what somebody bought. ~~writes the access log~~ → the access log comes with disputes, step 7.4 (decided 1 Jan 2027) |

**Saved trips**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| POST | `/saved-trips` | buyer | `{ purchaseId }` → `SavedTrip` (one per purchase; returns the existing one) |
| GET / PATCH / DELETE | `/saved-trips/:id` | S | Read, edit title/notes, delete |
| POST / PATCH / DELETE | `/saved-trips/:id/days[/:dayId]`, `.../stops[/:stopId]` | S | Same shapes as the editor; pin optional on own stops |
| PUT | `/saved-trips/:id/stops/:stopId/photos` | S | `{ photoIds[] }` (seller's photos already in the trip or own `saved_trip` photos; ≤ 50 own per trip) |

**Reviews and reports**

| Method | Path | Auth | Request → Response |
|---|---|---|---|
| PUT | `/guides/:code/review` | buyer, paid | `{ rating, body }` → `Review` (create or edit) |
| POST | `/reports` | U (≤ 10/day) | `{ target: { guideCode \| reviewId \| handle }, reason, explanation? }` → 201 |
| POST | `/public/dsa-notices` | P, T (≤ 5/day per IP) | `{ name, email, contentUrl, explanation, goodFaith: true }` → 201 + receipt email |

**Moderation and admin** (every action takes `{ ground, termsClause?, facts, resolves: { reportIds[], flagIds[] } }`, writes a decision + audit entry and sends the statement of reasons)

| Method | Path | Auth | Action |
|---|---|---|---|
| GET | `/admin/queue?cursor=` | M | Open reports + auto flags (`admin_queue` view) |
| GET | `/admin/queue/:kind/:id` | M | Context: similar guide, matching photo, reporter comment |
| POST | `/admin/reports/:id/dismiss`, `/admin/flags/:id/dismiss` | M | Dismiss |
| POST | `/admin/reviews/:id/hide` | M | Hide review |
| POST | `/admin/guides/:id/adult-flag` | M | Add 18+ |
| POST | `/admin/guides/:id/removal` | M | Remove from sale (buyers keep access) |
| POST | `/admin/guides/:id/takedown` | M | Illegal: no access for anyone, refunds all buyers (job), saved trips deleted, photos erased |
| PUT / DELETE | `/admin/sellers/:userId/badge` | M | Grant / remove Trusted (removal locks it) |
| PUT / DELETE | `/admin/users/:userId/suspension` | M | Suspend (sessions deleted, guides unpublished) / lift |
| POST | `/admin/purchases/:id/refunds` | A, `Idempotency-Key` | `{ amountCents, reason }` → `Refund` (202 while pending) |
| GET | `/admin/purchases?buyer=&guide=` | A | Purchase lookup |
| POST | `/admin/photos/:id/erase` | A | GDPR / takedown photo erasure (tombstone) |
| PUT | `/admin/users/:userId/role` | A | Set role |
| GET | `/admin/audit?entityType=&entityId=` | A | Audit trail |

**Demo, webhooks, health**

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/demo` | P, T, ≤ 3/hour per IP | Creates the 24 h demo account (anonymous plugin) + draft + sample sales → session cookie + `Me` |
| POST | `/api/webhooks/stripe/live`, `/test` | Stripe signature | Connect events (raw body) |
| GET | `/api/health` | P | Through CloudFront for uptime checks: process + DB ping (cached 5 s) |
| GET | `:9464/health/live`, `:9464/health/ready`, `:9464/metrics` | cluster only | Probes, Prometheus |
