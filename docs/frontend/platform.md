# Frontend: maps, i18n, SEO, cookies, responsive, browser security

## Maps

- **MapLibre via `react-map-gl`**, lazy-loaded only where a map is shown (~~preview: when it scrolls into view~~ → always when it comes near the screen). A fixed-size placeholder avoids layout shift. **Built** (31 Dec 2026): `WorldMap` in `features/map`; if its code can't load or the browser can't draw maps, a sentence takes its place and the page goes on. Its code (about 285 kB compressed, plus a worker of 144 kB) is larger than the rest of the app, so nothing else may import `map-canvas.tsx`. The preview map has a **lower max zoom** (~13, tune) than the reader, to save tile requests (decided 20 Dec 2026).
- **Our own styles:** ~~two style JSON files (light, dark) built~~ → one style made in the browser (31 Dec 2026: files would repeat the colours of `design/tokens.css`) from Protomaps' base layers with the page's `--map-*` tokens; ~~swapped~~ → made again when the theme changes. Quiet basemap, no POI icons (our stops are the POIs), no road numbers, one-way arrows or house numbers. Details: `design/README.md`.
- **Self-hosted assets:** tiles `/tiles/<map-version>/{z}/{x}/{y}` (browser cache 30 days; the version changes when the world map is refreshed), glyphs (Protomaps **Noto Sans**, includes Japanese/CJK) and a few sprites under `/assets/map/`. Labels in the UI language (`name:xx`). **"© OpenStreetMap"** always visible.
- **Pins:** ~~one GeoJSON layer~~ → elements of the page on top of the map (`features/map/map-marks.tsx`, 31 Dec 2026: a map layer can't draw dashed circles, and a guide has at most 5 pins here; ~~look again for the reader, which shows every stop~~ → looked at again 1 Jan 2027: the reader uses them too. A trip has some tens of stops, far fewer than where a layer wins; same look, and they can be pressed. Pins of the other days step back); numbered pins in the day colour (8 colours, day 9 reuses day 1). Hidden stops: dashed city-level circles, never a point. They are 5 km around the rough area and grow with the zoom, so coming closer never makes a place look more exact.
- **Behaviour:** zoom to fit each day when switching days; two-finger pan on scrolling pages (cooperative gestures); north stays up, because there is no compass to turn the map back with; full-screen mode in the reader, made by the page itself: iPhones only give videos a full screen. One finger moves the map there. (`features/map/map-moves.tsx`, 1 Jan 2027.)
- **Editor:** tap to place, drag the pin, or place search; photo GPS is only a suggestion. No road lines.
- **Emergency switch:** config `MAP_STYLE_URL` → OpenFreeMap (their colours, their credit line). A page's loader passes it to `WorldMap`, and only then may the browser reach that address. The first page a visitor opens carries it to the next ones (`data-map-style` on `<html>`). How: `infra/README.md` "World map".
- **On the laptop:** `pnpm dev` and Storybook show the real site's tiles, letters and icons (`apps/web/dev-proxy.ts`); `pnpm dev` also serves the sample guide's pictures.
- **Accessibility:** the stop list is the equivalent of the map; every map action can be done from the list.

## i18n

- react-i18next; locale files in `packages/i18n` (shared with emails); namespaces per feature; SSR inlines only the namespaces the page uses; typed keys; a CI test fails on missing keys.
- `Intl` for money ("€8" / "8 €"), dates, plurals, country names (`Intl.DisplayNames`).
- **Guide content stays in the seller's language** with `lang="…"` on its elements and a language badge.
- **No automatic redirect** by browser language (cached pages must be identical). A one-time "Ver en español?" suggestion banner instead; the choice is kept in localStorage. Signed-in users: switching language also updates the profile locale (`PATCH /me`), used for emails.
- Translations: EN is the source; ES/IT/FR reviewed by a person; legal texts reviewed by the lawyer.

## SEO and sharing

- Each route's `meta` sets title, description, canonical, `hreflang` (en, es, it, fr, `x-default`; absolute URLs; each language is its own canonical), Open Graph and Twitter `summary_large_image`. Guides: "9 days in Japan · €8" + cover; profiles: avatar. Built for guides (31 Dec 2026, `lib/seo`; the web pod gets the address of the site as `SITE_URL`).
- **Filtered results:** a country-only filter → canonical to the country page; anything more → `noindex, follow`. App pages → `noindex`; `robots.txt` blocks app routes and `/api/`.
- **Sitemap:** index → guides, sellers, static pages; each URL lists its 4 language versions; built from `/public/sitemap` (demo guides never appear).
- **Structured data:** `WebSite` + `BreadcrumbList` at MVP; `Product` + `AggregateRating` in V1 (as planned).

## Cookies

**No cookie banner.** Only necessary cookies: Better Auth session (+ its 5-minute cache cookie) and the short-lived sign-up consent cookie. Language, theme and "someone signed in here" (no name, 30 Dec 2026) live in localStorage; fonts and maps are self-hosted; Sentry sets no cookies; Stripe.js is never loaded (Checkout is a redirect); Turnstile is a security check. A Playwright test asserts that public pages set **no** cookies and signed-in pages set only the allowed names. Adding a TikTok Pixel, ads or embeds later → consent banner first.

## Responsive scaling (small phones to 4K)

**Goal:** no sideways scrolling and nothing cut off from **320 px** (small phones; also the WCAG 2.2 "reflow" rule at 400% zoom) to **3840 px** wide, and a UI that neither looks tiny nor stretches on 2K/4K screens. Solved once in the design system, checked automatically, never page by page.

**Sizes**
- Everything in **`rem`** (never `px` for type, spacing or widths), so the user's font setting and zoom always work.
- **Fluid type** with `clamp()` for headings (tokens in `design/tokens.css`): guide title 32 → 56 px, section titles 22 → 28 px; body stays 16 px; nothing below 12 px.
- **Never** scale the whole page with viewport units (`html { font-size: 1vw }`): it breaks zoom and accessibility.

**Big screens (2K and above)**
- **Gentle root-size step:** `html { font-size: 106.25% }` (17 px) from 1920 px wide and `112.5%` (18 px) from 2560 px. Because everything is in `rem`, the whole UI grows 6–12% with one rule; it's a percentage, so user settings still win.
- **Width limits, not stretching:** text ≤ 70 characters per line; page content ≤ 70rem (1120 px at 16 px); card grids up to 90rem.
- **Grids add columns, cards keep their size:** `repeat(auto-fill, minmax(16rem, 1fr))` with a maximum column count per page.
- **Maps take the extra space** (reader: the list keeps its width, the map fills the rest).
- **Photos never shown larger than their file:** the cover is full-bleed on phones only; on desktop it sits inside the content width. Needs the photo Lambda's `screen` variant to be at least 1600 px wide.

**Small phones (320–360 px)**
- **Base-layer defaults:** `min-width: 0` on flex and grid children; `overflow-wrap: anywhere` on user content (titles, handles, notes, URLs); `hyphens: auto` (pages set `lang`); media `max-width: 100%`; `text-wrap: balance` on headings, `pretty` on paragraphs.
- **Components:** buttons may wrap to 2 lines (min height 44 px) rather than overflow; tables (dashboard, admin) become stacked cards below `md`; horizontal rows (chips, related guides) scroll on purpose inside their own box (`overflow-x: auto`, `overscroll-behavior-x: contain`, scroll snap).
- **Container queries** (built into Tailwind v4, `@container`): cards, stop cards and the buy card adapt to the space they get, so the same component works in a 320 px sheet and a 2560 px grid.
- **Mobile viewport:** `dvh`/`svh` instead of `vh`; `viewport-fit=cover` + `env(safe-area-inset-*)` for the sticky buy bar, bottom sheets and bottom tabs; zoom is never disabled.

**Breakpoints:** Tailwind defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280, `2xl` 1536) + `3xl` 1920 and `4xl` 2560. The base design is drawn at 320 px.

**Enforcement**
- **Playwright overflow test** on every key page at **320, 360, 390, 768, 1024, 1440, 1920, 2560, 3840 px**: fails if `scrollWidth > clientWidth` and lists the elements that stick out. Also run at 200% text size.
- **Pseudo-locale** `en-XA` (dev and tests only): every string ~40% longer with accents, so long FR/IT/ES translations can't break layouts unnoticed.
- **Storybook** viewport presets with the same widths.
- **Lint** (`eslint-plugin-better-tailwindcss`, Tailwind v4 support, + `no-restricted-syntax`): bans `h-screen`/`100vh` (use `dvh`), fixed pixel widths (`w-[…px]`, `min-w-[…px]`), `overflow-x-hidden` on page wrappers (it hides bugs and breaks sticky elements), and `user-scalable=no`.

## Errors in the browser

Built 28 Dec 2026: `apps/web/app/lib/error-tracking/`, on the shared `packages/error-tracking`. What may be sent, and why it isn't Sentry's usual package: `backend/cross-cutting.md` "Sentry".

- **It costs a page almost nothing.** Pages only listen for errors. Sentry's client is a file of its own that a browser loads when it has an error to send, so most visits never do; the size check leaves it out by name, like the translations. An error before the page's own code runs is missed.
- **Sent:** an error in our own files, with the place in the code, the route as the code names it, and the release. The visitor's page, address, clicks and typing never are.
- **Not sent:** errors of extensions and of other scripts; an answer of the API or a page that doesn't exist (the server reports its own failures); a visitor who is offline or moved on; and what React repaired by itself, nearly always a page an extension had changed.
- **How many:** five per visit, and before each one the page asks our web server (`apps/web/server/error-allowance.ts`), which says yes only so many times a day, and a few times to the same error (a browser that blocks Sentry asks too, and then sends nothing). So one broken page that everybody opens can't use up the month's free events. The question holds a hash of the error, nothing about the visitor. Sentry's free plan has no such limit of its own.
- **Not covered:** the address errors go to is public, as with every website that uses Sentry. Someone who sends made-up ones to it on purpose can use up the month, or the day's questions to our web server, and nothing on our side stops that.
- **Our own lines:** only the browser needs help. Its source maps go to Sentry with each build (`infra/ci-cd.md` "`build.yml`") and are never public. The API and the web server read their own maps from their start; the web image leaves out the maps of packages, which would cost 15 MB of memory.
- **How it knows where to send:** the web server writes the address and the release into `<html>`. Without the setting (local, tests, CI) nothing listens at all.

## Security in the browser

- **Content-Security-Policy** (set by the `web` pod, `apps/web/server/csp.ts`): `script-src 'self'` + ~~nothing inline~~ → a fresh **nonce per response** (`'nonce-…'`) for React Router's inline hydration scripts, React's streaming scripts and the theme script (decided 22 Dec 2026: React Router needs inline scripts; never `'unsafe-inline'`) + Turnstile; `connect-src 'self'` + the S3 upload host + Sentry ingest + Turnstile + the other map service, only while the emergency switch is on (31 Dec 2026); `img-src 'self' data: blob:`; `worker-src` ~~`blob:` (MapLibre, `heic-to`)~~ → `'self'` (MapLibre's worker is a file of ours, 31 Dec 2026) and `blob:` (`heic-to`); `frame-src` Turnstile; `frame-ancestors 'none'`; `default-src`, `style-src`, `font-src` `'self'`, `object-src`/`base-uri` `'none'`. ~~The theme script is allowed by hash.~~ → The theme script carries the nonce too. Zod runs `jitless` in the browser so it never tries `eval` (`packages/shared/src/zod.ts`, where every schema takes its `z`).
- Redirect targets after sign-in are checked to be same-site paths (`apps/web/app/lib/redirect`).
- **Passwords** (21 Dec 2026): never stored in the browser by our code (only the browser's own password manager); the reset token comes in the URL fragment (`#token=`, never sent to any server), is read once, sent to the API and removed from the address bar (also when a link is opened again in the same tab, 30 Dec 2026); the reset page sets `Referrer-Policy: no-referrer` and loads no third-party script; ~~Sentry's `beforeSend` drops URL fragments and never captures form values~~ → nothing after `#` and no form value goes to Sentry ("Errors in the browser").
