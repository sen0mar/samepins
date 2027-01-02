# Frontend: routes, layouts, code, data, errors

## Routes

English has no prefix; Spanish, Italian and French use `/es/…`, `/it/…`, `/fr/…`. One route tree sits under an optional `:lang?` segment (anything other than `es|it|fr` → 404).

| Route | Page | Feature | Rendering and cache |
|---|---|---|---|
| `/` | Home | F04 | SSR; `s-maxage=300, stale-while-revalidate=600, stale-if-error=86400` |
| `/c/:iso/:slug` | Country page = results pre-filtered by country + intro | F04 | SSR, as home |
| `/guides?country=&styles=&lengthMin=&lengthMax=&budget=&months=&sort=` | Results | F05 | SSR, as home. **These parameter names are the CloudFront cache-key allowlist** |
| `/g/:code/:slug` | Guide preview + TikTok landing | F06 | SSR; `max-age=0, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=259200` (`max-age=0`: browsers keep a 301 or 410 for good otherwise); invalidated on publish/edit/unpublish/removal. Built 31 Dec 2026 (`features/guide-preview`); the buy sheet since step 3.6 (`features/checkout`), loaded only when it opens; reviews, related guides, Report and the seller's page join with their steps |
| `/@handle` | Seller profile ("link in bio") | F17 | SSR, as guide; invalidated on publish and handle change |
| `/how-its-built`, `/legal/:kind`, `/report` | Recruiter page, legal texts, DSA notice form | F26, F20 | SSR; `s-maxage=86400` |
| `/sitemap.xml`, `/robots.txt` | | F23 | `web` pod; `s-maxage=3600` |
| `/sign-in` | Sign-in and create account (`?redirect=`) | F01 | Browser: the server sends the page without the form, because a form that works before its code would put the password in the address; `private, no-store`, `noindex` (built 30 Dec 2026) |
| `/reset-password#token=` | New password from the emailed link (21 Dec 2026) | F01 | Browser; `private, no-store`, `noindex`; token rules in `platform.md` "Security in the browser" (built 30 Dec 2026) |
| `/library`, `/library/g/:code/:slug?` | Library, reader (`?purchase=` after Stripe, `?day=2` for the open day) | F08, F09 | Browser; `private, no-store`, `noindex`. Built 1 Jan 2027 (`features/reader`): the server sends the page without the guide, which only the buyer's browser asks for. The slug is there to be read: a wrong or missing one works too. Saved trips join with their step |
| `/trips/:id` | Saved trip | F09 | Browser |
| `/account` | Settings, password, delete account | F02 | Browser; `private, no-store`, `noindex`. Built so far (30 Dec 2026): the password section, reached by clicking your name in the header |
| `/sell` | Onboarding or dashboard (by seller status) | F10, F16 | Browser; `private, no-store`, `noindex`. Built so far (30 Dec 2026): onboarding, reached from `/account` |
| `/sell/guides/:id/{basics,days,budget,preview,publish}`, `/sell/guides/:id/visitor-view` | Editor, "see as a visitor" | F11–F15 | Browser |
| `/admin`, `/admin/queue/:kind/:id`, `/admin/purchases`, `/admin/audit` | Moderation | F21 | Browser, separate lazy chunk, `noindex` |

**Rules:**
- A wrong slug, an uppercase handle or an old handle → **301** to the canonical URL. An unknown guide → 404 (cached 1 min). A guide removed for everyone → **410** "no longer available" (buyers who keep access still read it in their library).
- `/@handle` is a `/:segment` route that accepts only values starting with `@` (React Router can't match partial segments).
- **Photo URL validity:** each weekly-rotating signed URL must stay valid longer than the page's `s-maxage + stale-while-revalidate + stale-if-error` (≈ 4 days for guides and profiles).
- `?buy=1` (the buy sheet is open, also after sign-in) and `?purchase=<id>` (back from paying) are not in the cache key, so the cached page stays the same. The sheet follows the address: "back" closes it. CloudFront doesn't pass them on, so a link that carries one needs the guide's slug: the redirect to it would lose them.

## Layouts

| Layout | Used by | Contents |
|---|---|---|
| Root | everything | `<html lang>`, theme script, i18n + Query providers, toasts, demo banner slot |
| Public | home, country, results, legal, how-it's-built | Header (logo, discover, language; user menu loads in the browser), footer (legal links, Report, How it's built, Try the demo) |
| Landing | guide preview | Minimal header, sticky buy bar |
| Link-in-bio | `/@handle` | Profile header first, large guide cards, share button |
| Auth | sign-in, finish sign-up | Centred card |
| App | library, trips, account, sell | Bottom tabs on phones (Discover · Library · Sell · Account), side nav on desktop; requires sign-in. Built so far (30 Dec 2026, `routes/app/signed-in-layout.tsx`): the public header and footer, and the way to sign-in for a visitor or when the session ends; ~~the tabs come with the pages they lead to~~ → since 1 Jan 2027 the tabs (`components/layout/app-nav.tsx`), without Discover until that page exists. Each page sets its own width |
| Editor | `/sell/guides/:id/*` | Full screen, steps, save status, publish checklist |
| Admin | `/admin/*` | Desktop-first tables; role guard |

## Code structure

```
apps/web/app/
  routes/                thin route modules grouped by layout: public/ app/ sell/ admin/
  features/
    level 1 (building blocks)
      map/               MapLibre wrapper, styles, pin and area layers (lazy)
      photos/            upload pipeline (HEIC, presigned POST, progress, polling; built 2 Jan 2027); the photo viewer is in reader/
      itinerary/         photo, stop card and trip facts (built 1 Jan 2027), sortable list (used by preview, reader, editor, saved trips)
    level 2 (domains)
      auth/ account/ catalog/ guide-preview/ checkout/ reader/ saved-trips/
      guide-editor/ seller/ seller-profile/ reviews/ reports/ admin/ demo/
  components/ui/         shadcn primitives (themed by design/tokens.css)
  components/layout/     headers, footers, nav, page shells
  lib/                   api client, query client, i18n, seo (meta/hreflang/OG/JSON-LD), errors, format
```

- Only a feature's `index.ts` can be imported. Level 2 may import level 1; same-level imports and cycles are lint errors (`eslint-plugin-boundaries`, `import-x/no-cycle`). Routes may import any feature.
- More than ~12 files in a folder → subfolders (e.g. `guide-editor/{days,stops,uploads,budget,publish}`).
- Locale files live in `packages/i18n`; schemas, contracts, error codes, limits and `computeSaleSplit` in `packages/shared`.

## Data loading and state

- **Public routes:** `loader` (server) calls `http://api.<ns>.svc:3001/api/v1/public/*`; `clientLoader` calls `/api/v1/public/*` via `queryClient.ensureQueryData`. Both use the same query definition (key + contract). On first load the browser reuses the server data (no double fetch).
- **Personal parts of public pages:** `/me` (header; only asked in a browser where someone signed in, which `lib/session` notes in localStorage, 30 Dec 2026) loads after hydration; `/guides/:code/viewer` (buy state) ~~too~~ → only once the buy sheet opens, so most visitors never ask it (31 Dec 2026); placeholders keep the same size (no layout shift).
- **App routes:** `clientLoader` checks the session (`/me`) and redirects to `/sign-in?redirect=<same-site path>`; data through TanStack Query hooks; mutations through `useMutation`.
- **Typed client:** `api(contract, input)` from `packages/shared/src/contracts`; responses are typed (parsed with Zod in dev and tests only, to keep the browser fast).
- **Pagination:** "Load more" with the API's `nextCursor` (no page numbers; no totals).
- **Guide editor store (Zustand):** `draft` (days and stops, normalised), `selection` (open stop, sheet), `uploads` (queue), `save` (status). The server is the truth; the store is loaded from `GET /guides/:id/editor`.
- **Autosave:** debounced 800 ms per field and on blur; PATCH per entity; status "Saved · Saving… · Offline, will retry"; retries with backoff; `useBlocker` + `beforeunload` while changes or uploads are pending. Last write wins (backend open question).
- **Saved trips:** TanStack Query mutations with optimistic updates (no Zustand).

## Errors

| Code / status | UI |
|---|---|
| Field `errors[]` (400) | `applyProblemToForm` → message under each field |
| 401 | Sign-in, then back to the same page (not on the sign-in, create-account, reset and change-password forms, which show their own errors; 21 Dec 2026) |
| Wrong email or password (401 from `/api/auth/sign-in/email`) | "Email or password is wrong" on the form |
| `EMAIL_NOT_VERIFIED` | Code step: "We've sent you a new code" |
| Wrong or expired code, `TOO_MANY_ATTEMPTS` | Field error; "Send a new code" |
| `PASSWORD_COMPROMISED` | Field error: "This password appeared in a data leak, choose another" |
| `PASSWORD_CHECK_UNAVAILABLE` (503) | "We can't check your password right now, please try again in a few minutes"; the form keeps what was typed |
| ~~Invalid or expired reset token~~ → `INVALID_RESET_LINK` | "This link has expired" + send a new one |
| `WRONG_PASSWORD` (change password) | Field error under "Current password" |
| `REAUTH_REQUIRED` | "Sign in again to continue" (account deletion) |
| `PROFILE_INCOMPLETE` | "Finish sign-up" page |
| `HANDLE_TAKEN`, `HANDLE_CHANGE_TOO_SOON` | Field error with the date when a change is allowed |
| `PUBLISH_REQUIREMENTS` | Publish checklist with links to each missing item |
| `PHOTO_MATCHES_OTHER_SELLER` | Blocked screen: the seller's own matching photos, the reason, how to contest |
| `GUIDE_HAS_SALES` | Offer "Unpublish" instead |
| `PHOTO_IN_USE` | "Remove it from its stops first" |
| 404 | Not-found page |
| 429 | "Slow down" (+ Turnstile if the API asks) |
| 5xx / network | Toast "Something went wrong (ref abc123)" + retry |
| API unreachable | Banner; cached public pages keep working |

Unknown codes fall back to a message by status. Error boundaries per layout; Sentry for the React side~~ with `sendDefaultPii: false`~~, no session replay: `platform.md` "Errors in the browser".
