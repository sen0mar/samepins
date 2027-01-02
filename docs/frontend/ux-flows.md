# Frontend: key UX flows

## Key UX flows

### Sign-in (F01)
1. The **"I'm 15 or older and accept the Terms"** checkbox sits above the buttons and is shown to **every** ~~sign-in~~ → Google sign-in and every email sign-up (21 Dec 2026, see step 2) (we can't tell new from returning users with Google). ~~Buttons are~~ → The Google and "Create account" buttons are (21 Dec 2026) disabled until it's ticked; ticking calls `POST /api/v1/auth/signup-consent`, and the box stays empty if that fails (30 Dec 2026).
2. ~~Google, or email → 6 code boxes (`autocomplete="one-time-code"`, paste works, resend after 60 s, invisible Turnstile).~~ → (21 Dec 2026) Google, or email + password, with "Sign in" / "Create account" tabs on `/sign-in`:
   - **Sign in:** email + password (`autocomplete="current-password"`, show/hide button, paste and password managers work), "Forgot password?" link. One error message for a wrong email or password. Unverified email → the code step below.
   - **Create account:** name, email, password (`autocomplete="new-password"`, live hint "at least 12 characters", no symbol rules), the password again (added 30 Dec 2026: checked on the page only, the API gets one; one button shows both), then **6 code boxes** to verify the email (`autocomplete="one-time-code"`, paste works, resend after 60 s), with a note to look in the spam folder (added 30 Dec 2026). Invisible Turnstile on both.
   - The 15+ checkbox is required on "Create account" and above the Google button; signing in with a password doesn't need it.
3. Back to `redirect` (same-site paths only). `PROFILE_INCOMPLETE` → finish sign-up.
- **In-app browsers (TikTok, Instagram):** Google blocks OAuth there. Detected in the browser: ~~email code first~~ → email + password first (21 Dec 2026) + "Open in your browser" tip.
- **Demo account:** "Leave the demo to sign in".

### Password reset and change (F01, F02; 21 Dec 2026)
- **Forgot password?** (sign-in page): email field → always "If an account exists, we've sent a link". The link opens `/reset-password`: new password twice → "Password changed, please sign in" (every device is signed out). Expired or used link → "This link has expired" + send a new one. The email field is on the sign-in page itself, `/sign-in?forgot=1` (30 Dec 2026), and keeps `?redirect=`.
- **`/account` → "Password and sign-in":** change password (current + new; other devices signed out), "Forgot your current password? Email me a reset link", and "Set a password" for Google-only accounts (sends the same link). Shows which sign-in methods are linked (email, Google). Hidden in demo accounts.

### Discover (F04, F05)
- **Home:** hero, country chips, "Recent" and "Top rated" rows; intentional empty states at launch.
- **Results:** on phones a "Filters" bottom sheet (country, length, budget range, style, season), active-filter chips, sort menu, "Load more". Filters live in the URL. A "How results are sorted" link (legal transparency).
- **Empty:** "No trips for Portugal yet. Be the first to sell yours."

### Preview → buy (F06, F07, F22)
- **Page:** see "Guide preview page" in `design/README.md` (and "Visual design" in `overview.md`). The sticky buy bar shows the price, the main button and "Instant access · All sales final · Online only".
- **"Buy" opens a bottom sheet** (dialog on desktop), driven by `/guides/:code/viewer` (built 31 Dec 2026, `features/checkout`; a native `<dialog>`). While no money is real, it says so and shows which card to use:

| Viewer state | Sheet shows |
|---|---|
| `sign_in` | Sign-in, then back to the guide with `?buy=1` |
| `not_eu_location`, `not_eu_residence` | "Not available in your country yet" |
| `residence_missing` | Country of residence picker (EU countries + "Other") |
| `age_needed` | Inline birth-date field, "can't be changed later" (`PUT /me/birth-date`) |
| `owned` / `own_guide` | "Open your guide" → the reader / "This is your guide" |
| `demo_real_guide` | "Demo accounts can't buy real guides" + link to sample guides |
| `seller_unavailable`, `suspended` | "This guide can't be bought right now" |
| `canBuy` | Price; "Online only, no download"; the **unticked, required waiver checkbox** (wording from `legal_texts`); "All sales are final, except if a guide isn't as described"; "Pay securely with Stripe" → `POST /checkout` → redirect to Stripe |

- **After paying:** the reader opens with `?purchase=<id>`: "Confirming your payment…", polling `GET /purchases/:id` every ~1.5 s, then the guide; after ~30 s "Still processing, we'll email you". Cancel → back to the guide.
- **No Stripe.js** on our pages (Checkout is a redirect).

### Reader (F08)
Built 1 Jan 2027 (`features/reader`), except the last line. The library (`/library`) lists the bought guides with who made them and when they were bought; one that is no longer sold says so and still opens.
- Phones: map on top (collapsible, full-screen button), sticky day tabs, stop list. The first tab is the whole trip: facts, summary and tips. The open day is in the address (`?day=2`), because a phone forgets the page while Google Maps is open. Desktop: list left, map right (sticky).
- ~~Tapping a stop~~ "Show on the map" on a stop highlights its pin; tapping a pin opens its day and scrolls to the stop.
- Each stop: photo carousel + full-screen viewer, notes, price, "Open in Google Maps" (`https://www.google.com/maps/search/?api=1&query=<lat>,<lng>`).
- **Expired photo URLs (12 h):** if an image fails, the guide query refetches, unless it is younger than a minute (then the photo itself is broken).
- "Save to my trips", review prompt, Report.

### Saving a trip (F09)
"Save to my trips" → `/trips/:id`, labelled "Private · only you can see this". Reorder (drag or up/down buttons), delete, add own stops (pin optional), notes, own photos (≤ 50). No publish action anywhere.

### Guide editor (F11–F15)
- **Steps:** basics → days & stops → budget → preview stops → price & publish. The publish checklist is always visible.
- **Stop sheet:** place search (sets pin, city, country), draggable pin or tap on the map, "Use photo location" chip when a photo has GPS, category, notes, price + currency, "18+ place".
- **Photos:**
  - The picker accepts JPEG/PNG/WebP, so iPhones convert HEIC themselves.
  - Desktop `.heic` (dragged in) → `heic-to` in a Web Worker (lazy; its `csp` build, the one our Content-Security-Policy lets run), then **the EXIF is copied into the JPEG** (`exifr` + `piexifjs`) so camera EXIF and GPS survive: only the camera's name and the place, all that the Lambda reads.
  - **No resizing in the browser** (the Lambda needs the original EXIF).
  - Presigned POST to S3 with XHR for **% progress**; 3 at a time; states: converting → uploading % → processing (poll `GET /photos?ids=` every 2 s) → ready / failed (retry); paused offline. Built 2 Jan 2027 (`features/photos`): one queue per page, a place on the page for each photo, and after 10 minutes of processing it counts as failed.
  - Limits shown up front: 20 MB, 10 per stop, 150 per guide, ≥ 5 to publish.
- **Preview stops:** a ★ toggle on each stop with a "3/5" counter; 18+ stops disabled with a reason. "See as a visitor" renders the real preview components with `GET /guides/:id/draft/preview`.
- **Budget:** amount + currency, live "≈ €1,180 · ≈ €131/day" (`/fx/latest`), "prices from <month year>", budget tips.
- **Price:** whole euros €5–50; "You earn ≈ €X per sale" from `computeSaleSplit` (`packages/shared`).
- **Editing a live guide:** banner "You're editing a copy; the live guide changes when you republish" + "Discard changes".

### Publishing (F14)
- Button disabled until the checklist is complete; if Stripe onboarding isn't finished it becomes "Finish Stripe setup".
- **Live** → success screen: copy link, share (Web Share API), "Put it in your TikTok bio" tip.
- **Blocked** (422 `PHOTO_MATCHES_OTHER_SELLER`) → blocked screen (see "Errors" in `architecture.md`).
- **Flagged** → no UI change (checks run after publishing); the seller gets the statement-of-reasons email.

### Seller onboarding and dashboard (F10, F16)
- `/sell` without a seller account: intro (what you earn, the rules) → birth date if missing (18+) → private person / business (+ business name; at launch "business" shows "not available yet") → country they live in (31 Dec 2026) → seller agreement checkbox → `POST /seller` → Stripe. Return: "Done", "Pending" or "Action needed" + "Continue setup" (`POST /seller/onboarding-link`). Drafts are allowed before onboarding is done. While Stripe is in test mode a notice says that no money is real; "Done" also asks the seller to turn off Stripe's own receipt emails (30 Dec 2026). Before and after the sign-up, "What buyers see about you" says what Stripe shows buyers and how to keep a phone number and address private (1 Jan 2027).
- Dashboard: earnings and sales totals; per guide: status (Live, Draft, Unpublished, Removed), sales, gross, commission, earnings, actions (edit, unpublish, view, copy link); profile link; links to the Stripe dashboard and the yearly summary. Demo shows sample stats.

### Reviews, reports, admin, demo (F19–F21, F03)
- **Reviews:** written from the reader (star radio group + text ≤ 2,000, editable). On the preview: average, count, "Only buyers can review", "Load more"; deleted accounts show "Former traveller".
- **Reports:** signed in → dialog with reasons (copied content, wrong or fake info, offensive, spam, should be 18+, other) + comment. Signed out → `/report` (DSA form, content URL pre-filled, Turnstile). Clear confirmation in both cases.
- **Admin:** queue (cursor) → item page with side-by-side context (similar guide, matching photos, reporter comment) → action form (ground, terms clause, facts, which reports/flags it resolves) → confirm dialog previewing the statement of reasons. Refund dialog creates one `Idempotency-Key` when it opens, so retries are safe.
- **Demo:** "Try the demo" (footer + How it's built) → Turnstile → `POST /demo` → a short demo start page. Lime sticky banner "Demo · expires in 23 h · Leave demo"; "Sample" labels on sample guides.
