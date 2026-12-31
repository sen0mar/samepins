# Product: selling requirements (seller, editor, publish, dashboard, profile)

**F10 Become a seller.** As a user, I want to set up selling so that I can get paid.
- "Start selling" first asks whether I sell as a **private person or a business**, and requires me to be 18 or older. At launch, "business" shows "not available yet" (decided 20 Dec 2026). It also asks the country I live in, from the EEA countries where Stripe opens accounts (31 Dec 2026).
- It then opens Stripe onboarding and returns me to the app with my status (done, pending, action needed).
- I can draft guides before onboarding is finished, but I can't publish until it is.

**F11 Guide editor.** As a seller, I want to build my guide day by day so that buyers can follow my exact trip.
- I can add, reorder and delete days and stops; every stop needs a pin (placed by click/drag or place search; photo GPS is only a suggestion).
- I can upload photos (JPEG/PNG/WebP, HEIC converted in the browser, max 20 MB each, 10 per stop, 150 per guide) and see processing status.
- I can set category, notes, an optional price with its currency and an "18+ place" tick box on each stop; drafts save automatically.

**F12 Trip budget.** As a seller, I want to give a rough budget so that buyers can filter by what they can spend.
- The budget is required: an approximate amount per person for the whole trip, flights not included, in the currency I paid.
- It is shown with an approximate EUR amount, a per-day figure and a "prices from <month year>" label.
- A budget tips field lets me explain how to spend less or more.

**F13 Preview stops.** As a seller, I want to choose which stops are shown before purchase so that I show my best places.
- I must choose between 1 and 5 stops; 18+ stops can't be chosen.
- A "see as a visitor" button shows the preview exactly as buyers will see it.

**F14 Publish.** As a seller, I want to publish instantly so that I can start selling right away.
- Publish is enabled only when all requirements are met, and missing items are listed.
- A photo matching another seller's photo blocks publishing with a clear reason.
- Weaker signals (text similarity, no camera EXIF, or a strong route match with a guide I bought combined with one of those) let the guide go live and create an admin-queue item; pins alone never block or flag.
- Publishing makes the guide public and refreshes its cached pages (CloudFront invalidation).

**F15 Edit / unpublish.** As a seller, I want to update or withdraw my guide so that it stays accurate.
- Edits to a live guide re-run the automatic checks and refresh its cached pages.
- Buyers keep the version they bought (snapshot).
- Unpublishing hides the guide from new buyers; existing buyers keep access.

**F16 Seller dashboard.** As a seller, I want to see my sales and earnings so that I know how I'm doing.
- Per guide: number of sales, gross, commission and my earnings.
- Before publishing and on the dashboard I see "you earn ≈ €X per sale".
- A link opens my Stripe dashboard for payouts.

**F17 Seller profile.** As a seller, I want a public page with all my guides so that I can use it as my TikTok "link in bio".
- `/@handle` shows avatar, name, bio, Trusted badge, social handles, average rating and published guides.
- The page is server-rendered, cached and has good link previews.
