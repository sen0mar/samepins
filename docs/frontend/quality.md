# Frontend: quality (accessibility, performance, testing)

## Quality

### Accessibility (WCAG 2.2 AA)
- shadcn/Radix components, `jsx-a11y`, axe in component tests (`vitest-axe`) and on key pages in Playwright.
- 2.2 points: tap targets ≥ 44 px; focus never hidden under the sticky header or buy bar (`scroll-padding`); every drag has a button alternative (reorder, pin placement); accessible sign-in (paste allowed, password managers work, show/hide password, no puzzle captcha); entered data remembered (country).
- Text contrast ≥ 4.5:1 and borders/icons ≥ 3:1 in both themes (checked in the mockup); visible 3 px focus ring; `prefers-reduced-motion` respected; alt text "Photo of <stop>", blurred photos hidden from screen readers; live regions for upload and save status; skip link.

### Performance budgets (mobile, 75th percentile; CI: `size-limit` + Lighthouse CI)
| Metric | Budget |
|---|---|
| LCP (cached public pages) | < 2.0 s |
| INP | < 200 ms |
| CLS | < 0.1 |
| JS, public page first load (gzip) | ≤ 120 kB (goal). ~~**CI caps it at 185 kB** for now~~ → **CI caps the home page at 152 kB and a guide page at 160 kB** since 2 Jan 2027 (the first cap of 185 kB: measured 178 kB in step 1.4: React + React Router ≈ 100 kB, Zod ≈ 30, i18next ≈ 15–20, TanStack Query ≈ 8; decided 22 Dec 2026); reaching 120 kB is an open question (`open-questions.md`). **183.4 kB since step 3.1** (30 Dec 2026): header, footer and signed-in state; **184.7 kB since step 3.2**, of which 0.6 kB is really loaded by public pages. The check leaves out what a public page never loads (`apps/web/.size-limit.js`): the code of the sign-in, reset and account pages, the signed-in part of the header, translations (since step 3.4 also the map's). Libraries every page needs are in one file (`vite.config.ts`). **Since step 3.5** (31 Dec 2026) `tailwind-merge` is gone (−8.9 kB) and each public page is checked on its own, without the code of the other: home **177 kB**, a guide page **184.7 kB**. The map's code is left out: it loads when the map comes near the screen. **Since step 3.6** (31 Dec 2026) our own small files that every page needs are one file too (−2.7 kB), and the buy sheet is left out: it loads when it opens. Home **177.2 kB**, a guide page **182.8 kB**. **Since step 3.7** (1 Jan 2027): home **176 kB**, a guide page **184.2 kB**. What the guide page and the reader share is a file of its own, `trip`, so the check can't miss it. Pages behind sign-in have no limit; the library and the reader load ~~198.8 kB~~ → **174.4 kB** each, without the map. **Since 2 Jan 2027 public pages load no Zod** (`architecture.md` "Typed client"): home **149.2 kB**, a guide page **157.7 kB** (173.3 and 182.5 before, counted the same way). The check no longer leaves files out by name, which would have hidden Zod's own file: it reads in the build which files each page loads first. Each limit is just above its page, so Zod (24 kB) can't come back unseen |
| JS, editor (without map) | ≤ 250 kB |
| CSS | ≤ 25 kB |
- Lazy chunks: MapLibre (~230 kB), `heic-to` (844 kB, only when someone drops a `.heic`), admin.
- Font: one self-hosted variable woff2 (Bricolage Grotesque, Latin + Latin-ext), preloaded, `font-display: swap`.
- Images: cover `fetchpriority="high"`, fixed aspect ratio, `srcset` (thumb, screen), ~~`blur.webp` placeholder~~ inline blur placeholder (`blurData` data URI from the API, no extra request; `blur.webp` only as fallback); below-the-fold images lazy. **The browser never builds photo URLs**; it uses the API's signed URLs (signature params are outside CloudFront's cache key, so images stay cached).
- Prefetch on hover/touch: route module + `queryClient.prefetchQuery`.

### Views beacon (V1)
After the preview page is visible, one `fetch(<views endpoint>, { method: 'POST', keepalive: true, credentials: 'omit' })`: no cookies, nothing stored on the device (so no consent needed), deduplicated on the server by an IP HMAC per day, bots ignored by user agent. The seller's own views are counted (no identifier to exclude them).

### Testing
| Level | Tools | What |
|---|---|---|
| Unit | Vitest | Hooks, editor store, formatting, error map |
| Component | Vitest + Testing Library + MSW + `vitest-axe` | What users see and do; MSW handlers typed from the contracts, data from `packages/test-utils` builders |
| E2E | Playwright (phone + desktop viewports) | Sign up, publish, buy, read; plus **cache safety** (public HTML identical signed in and out), cookie allowlist, OG tags present |
| Layout | Playwright | **No overflow** at 320 → 3840 px and at 200% text, with the `en-XA` pseudo-locale (see "Responsive scaling" in `platform.md`) |
| Visual / components | Storybook (from the first component) | Every `components/ui` and shared feature component, light + dark |
