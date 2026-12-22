# Frontend design: summary for the hub

> **Status: FINAL. Agreed with the user on 20 Dec 2026.**
> Fits `docs/infra/`, `docs/tech-stack/`, `docs/product/` (MVP F01–F26), `docs/payments-legal/`, `docs/database/` and `docs/backend/`.
> **Visual identity (approved 20 Dec 2026):** `design/README.md`, tokens in `design/tokens.css`, reference mockup `design/mockups/guide-preview.html`.
> **Budget:** €0 extra. No third-party scripts, fonts or trackers.
> No application code is written yet. Coding rules: TDD, small files and functions, feature folders with lint-enforced boundaries, no duplicated knowledge (`docs/tech-stack/`).

## In one paragraph

`apps/web` is a React 19 + React Router ~~v7~~ → v8 (framework mode; `tech-stack/overview.md`) app. **Public pages** (home, country, results, guide preview, seller profile, legal, "How it's built", report form) are **server-rendered by the `web` pod and cached by CloudFront**. They are identical for every visitor: personal parts (header avatar, buy button state) load in the browser after hydration. **App pages** (sign-in, library, reader, saved trips, account, selling, editor, admin) render **in the browser only**. Every SSR route has both a server `loader` (internal API port 3001) and a `clientLoader` (TanStack Query → `/api/v1`), so navigating inside the site never asks the `web` pod for data. The code is split into **levelled feature folders**. The API is called only through the **typed contract client**; errors arrive as problem+json `code`s that the UI translates. **Zustand is used only in the guide editor.** The UI is in EN/ES/IT/FR with the language in the URL. The look is a warm, bold Gen Z style with a calm treatment of money and legal text, WCAG 2.2 AA, light + dark.

## Decisions

| Area | Decision | Why |
|---|---|---|
| Rendering | Public pages SSR + CloudFront cache; app pages browser-only (`clientLoader` + `HydrateFallback`, `Cache-Control: private, no-store`) | SEO and link previews where they matter; no server work for private pages |
| Cache rule | Public HTML never depends on cookies; the `web` pod never reads them | CloudFront cache key = path (+ filter allowlist); nothing personal can be cached or leaked |
| Client navigation | Every SSR route also has a `clientLoader` that calls the API through CloudFront | No `.data` requests to the `web` pod; saves RAM on the 2 GB node |
| Route discovery | React Router `routeDiscovery: { mode: "initial" }` (lazy discovery off) | After a deploy, an old page's `/__manifest` call could reach a newer server and fail |
| Service worker | None at MVP | Guides are online only; avoids stale-bundle bugs |
| Server data | TanStack Query; one query definition per feature shared by `loader` and `clientLoader` | One fetching rule for SSR and browser |
| Local state | **Zustand only in the guide editor**; URL for filters; plain React state elsewhere | Matches the tech stack |
| Forms | React Hook Form + the **same Zod schemas** as the API contracts | Same validation in browser and API |
| Errors | `ApiProblem` (status, `code`, `requestId`, `errors[]`); a typed `code → message/action` map; error boundary per layout; Sentry (no PII, no replay) | Every error code has a translation (TypeScript fails the build otherwise) |
| Country page URL | `/c/:iso/:slug` (e.g. `/c/jp/japan`); slug cosmetic (user decision) | No clash with other top-level routes; slug can be localised |
| Age confirmation | **Inline in the buy sheet** (same "set once" birth-date field as settings) (user decision) | Buyer doesn't leave the purchase |
| Storybook | **From the first component**, deployed as static files next to "How it's built" (user decision) | Design system work needs it; recruiter showcase; €0 |
| Link-preview image | Ask for a **JPEG cover variant** from the photo Lambda (user decision) | Some apps don't show WebP previews; the V1 share-image Lambda replaces it later |
| Cookies | **No banner**: only necessary cookies; a Playwright test enforces it | Payments/legal decision |
| Dark mode | `.dark` class on `<html>`, default = system setting, choice kept in localStorage, set by a tiny inline script before first paint | Works with cached, identical HTML; no flash |
| Screen sizes | **320 px to 3840 px wide** supported; fluid type, a gentle root-size step on 2K+ screens, overflow-safe defaults, lint rules and an automated overflow test (see "Responsive scaling" in `platform.md`) (user decision) | Prevents the usual breakage: overflow on small phones, tiny or stretched UI on 2K+ screens |

## Visual design (approved)

Full record: `design/README.md`; tokens: `design/tokens.css`; mockup: `design/mockups/guide-preview.html`.

- **Look:** warm off-white background, near-black text, **one electric violet** for actions, **lime** for fun bits (price tags, stickers, demo banner), green for Trusted, ruby for 18+. Bold, narrow headings and a hard "sticker" shadow on primary buttons; prices and legal text always plain.
- **Tokens:** shadcn names (`background`, `primary`, `muted`, …) + ours (`highlight`, `trusted`, `adult`, `rating`, `pop`, `--map-*`, `day-1…8`), light and dark.
- **Type:** Bricolage Grotesque (variable, self-hosted via `@fontsource-variable/bricolage-grotesque`); scale 12–56 px; headings 800 weight, 80–90% width.
- **Spacing/radii:** Tailwind 4 px steps; `--radius: 1rem`; pill buttons, chips and badges.
- **Icons:** Lucide; one icon per stop category (sleep `bed`, eat `utensils`, see `landmark`, do `ticket`, transport `train-front`, other `map-pin`).
- **Photos and voice:** real phone photos, portrait 4:5, no stock; voice like a friend who just got back; fun never in prices or legal text.
- **Guide preview page:** cover + title → seller, Trusted, rating, language → facts → style tags → summary → map → day by day (free stops in full; hidden: "Day 4 · Kyoto · 3 stops", blurred, lock) → reviews → seller + Report → related guides. Sticky buy bar "€8 · Get the full trip · Instant access · All sales final · Online only"; on desktop a sticky price card with the full "All sales are final, except if a guide isn't as described" line.
- **Name:** ~~"Real Trip Itineraries" for now~~ → **Samepins** (`samepins.com`, decided 20 Dec 2026); ideas: Tripsteal, Daybook, Pinpath, Realroute, Copy My Trip (check trademarks and domains).
