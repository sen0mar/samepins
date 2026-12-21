# Frontend: hand-overs to other docs (history)

## Changes for other docs (to apply in the hub)

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

- **Architecture:**
  - **S3 photo bucket CORS rule** allowing `POST` from `https://samepins.com` (+ staging and `http://localhost:*` for dev): uploads go straight from the browser to S3 with presigned POST, which the "no CORS" note doesn't cover.
  - **Map glyphs and sprites** self-hosted under `/assets/map/` (Protomaps Noto Sans, incl. CJK) next to the tiles.
  - Cache-key filter allowlist for `/guides`: `country, styles, lengthMin, lengthMax, budget, months, sort`.
  - Photo Lambda: the `screen` variant must be **at least 1600 px wide** (sharp on large screens and 2× phones).
  - Photo Lambda also writes a **JPEG cover variant** for link previews (`og.jpg`, ~1200 px wide, signed like other variants) until the V1 share-image Lambda.
- **Tech stack:** add `@fontsource-variable/bricolage-grotesque`, `exifr` + `piexifjs` (copy EXIF into desktop HEIC conversions; otherwise converted photos get "no camera EXIF" flags and lose the GPS suggestion), Storybook from the start, `vitest-axe`, `size-limit`, Lighthouse CI, `eslint-plugin-better-tailwindcss` (layout rules); React Router lazy route discovery off; `design/` folder (tokens, mockups) in the repo layout.
- **Backend:** V1 views-beacon endpoint accepts requests without cookies (`credentials: 'omit'`) and deduplicates by IP HMAC per day. The JPEG cover URL is added to `GuidePreview`/`SellerProfile` for OG tags.
- **Features:** the 15+ checkbox is shown on every sign-in (not only sign-up); age confirmation can be done **inline in the buy sheet** (still set once), not only in settings.
