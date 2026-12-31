# Design: visual identity

> **Status: APPROVED by the user on 20 Dec 2026.**
> Reference mockup: [`mockups/guide-preview.html`](mockups/guide-preview.html) (the guide preview page + style guide, phone/desktop, light/dark, demo mode).
> Tokens ~~to paste into the app~~ → imported by `apps/web/app/app.css` (22 Dec 2026, single source): [`tokens.css`](tokens.css) (Tailwind v4 `@theme` + shadcn CSS variables).

## Name

~~Kept **"Real Trip Itineraries"** for now.~~ → **Samepins** (`samepins.com`, decided 20 Dec 2026). Ideas if it changes (check trademarks and domains first): Tripsteal, Daybook, Pinpath, Realroute, Copy My Trip.

## The look in one line

Warm off-white background + near-black text, **one electric violet** for actions, a **lime "highlighter"** for fun bits, solid colours for trust and 18+. Bold, narrow headings and a hard "sticker" shadow on primary buttons give the Gen Z feel. Prices, disclosures and legal text always stay plain and calm.

## Palette (semantic tokens, shadcn names)

| Token | Light | Dark | Use |
|---|---|---|---|
| `background` / `foreground` | `#FAF7F2` / `#16131F` | `#110F17` / `#F4F1FA` | Page, main text |
| `card`, `popover` | `#FFFFFF` | `#1A1722`, `#1E1A28` | Cards, sheets, dialogs |
| `primary` | `#5132E6` (white text) | `#A794FF` (dark text) | Main buttons, links, focus ring |
| `secondary` / `accent` | `#ECE7FB` | `#2A2536` / `#2C2640` | Soft buttons and panels / hover |
| `muted` / `muted-foreground` | `#F1ECE4` / `#5E5869` | `#221E2C` / `#ABA4B8` | Quiet areas, locked rows, secondary text |
| `destructive` | `#C2261D` | `#F2685C` | Errors, delete |
| `border` / `input` | `#E4DDD2` / `#8C8497` | `#2F2A3B` / `#6E6680` | Dividers / input + checkbox borders (3:1) |
| `highlight` (ours) | `#D4F53C` | same | Price tags, stickers, demo banner, "Sample" |
| `trusted` (ours) | `#0B7A55` | `#4FD1A0` | Trusted seller badge |
| `adult` (ours) | `#B0154F` | `#FF7AA8` | 18+ badge |
| `rating` (ours) | `#B87503` | `#FBBF24` | Stars |
| `pop` (ours) | `#16131F` | `#D4F53C` | Hard shadow on primary buttons |
| `day-1…8` | `#C8361E` `#5B3BE0` `#0F766E` `#B5179E` `#1D5FD1` `#3F7D1E` `#B45309` `#3D3A55` | same | Map pins, day pills (day 9 = day 1) |

**Accessibility:** all text pairs ≥ 4.5:1 and borders/rings/icons ≥ 3:1 in both themes (the mockup's style guide computes them live). Tap targets ≥ 44 px, 3 px focus ring, animations off with `prefers-reduced-motion`. Dark mode: `.dark` class on `<html>`, defaulting to the system setting, with a toggle.

## Type

- **Bricolage Grotesque**, one variable font (OFL), **self-hosted** via Fontsource (no Google Fonts request, so no cookie banner issue). Axes: weight, width, optical size. Latin + Latin-ext covers EN/ES/IT/FR.
- Headings: weight 800, width 80–90%. Body: 400–500, full width.
- Scale: 12 / 14 / 16 / 18 px fixed (`text-xs` … `text-lg`); larger sizes are **fluid** (`clamp()`): `text-xl` 22 → 28, `text-2xl` 26 → 32, `text-3xl` 32 → 40, `text-4xl` 40 → 56 px. Guide title 32 px on a 320 px phone, 40 px from ~430 px, 56 px on desktop. Nothing smaller than 12 px. Always `rem`.

## Spacing, radii, shadows

- Spacing: Tailwind default, 4 px steps. Page side padding 16 px at 320 px, 20 px from 360 px; content max `max-w-page` (70rem = 1120 px), card grids up to `max-w-wide` (90rem); text ≤ 70 characters per line.
- **Screen sizes 320 → 3840 px:** fluid headings; root size 17 px from 1920 px and 18 px from 2560 px (the whole UI grows 6–12%); grids add columns instead of stretching cards; the cover is full-bleed on phones only (inside the content width on desktop, so it's never upscaled). Rules and checks: `docs/frontend/platform.md`, "Responsive scaling".
- Radii: `--radius: 1rem` → sm 8, md 12, lg 16 (cards), xl 24 (sheets, big panels), full (buttons, chips, badges).
- Shadows: `sm` cards, `md` popovers and the desktop buy card, `sheet` for the bottom sheet, `pop` (hard 3 px offset) for primary buttons only.

## Components (see the mockup's style guide)

- **Buttons:** primary (violet + pop shadow), secondary, outline, ghost, destructive. Sizes 44 / 48 / 56 px, icon 44 px. All pill-shaped.
- **Chips:** static tags (32 px, muted); filter chips (44 px, toggle, selected = inverted).
- **Badges (24 px):** Trusted seller, 18+, language, Sample, Free preview, Private seller / Business.
- **Guide card:** 4:5 photo, badges top-left, lime price tag bottom-right, title, days + ≈ €/day, seller + rating.
- **Input / checkbox:** 48 px input, 24 px checkbox inside a 44 px+ tap row; error = red border + icon + text.
- **Bottom sheet (phone) / dialog (desktop):** the buy flow. Unticked withdrawal checkbox, error if you continue without ticking.
- **Toast** (dark pill, bottom), **skeleton** (shimmer, stops with reduced motion), **demo banner** (lime, top of page).
- **Sticker** ("Steal my trip ✦"): brand flourish, never carries required information.

## Guide preview page

Mobile-first, same markup on desktop (two columns from 900 px). Order on phones: cover + title → seller, Trusted badge, rating, language → facts (length, travelled, trip budget) → style tags → summary → map → day by day → reviews → seller block + Report → related guides → footer, with a sticky buy bar: **"€8 · Get the full trip · Instant access · All sales final · Online only"**. On desktop the buy bar becomes a sticky card (with the full "All sales are final, except if a guide isn't as described" line) above the map.

- **Free (preview) stops:** photos, category icon, name, notes, price (local currency ≈ €), numbered pin in the day colour.
- **Hidden stops:** "Day 4 · Kyoto · 3 stops", blurred thumbnails, lock icon, dashed outline.

## Map style (MapLibre + self-hosted Protomaps basemap)

- Quiet basemap so our pins stand out: warm land, soft blue water, light green parks, white roads with a thin casing, small bold labels with a halo, dashed admin borders, **no POI icons** (our stops are the POIs). Colours are the `--map-*` tokens, in a light and a dark style.
- **Exact pins** (free stops, and all stops after buying): filled day-colour circle, white 2.5 px ring, white number.
- **Hidden stops:** soft dashed circle at city level (`--map-area` at 16% fill), never a point.
- **"© OpenStreetMap"** credit always visible (bottom-right).

## Photos and voice

- Real phone photos from the trip, never stock. Portrait 4:5 for covers, stops and cards. Natural colour, no text burned into the photo. Full-bleed only for the cover. Hidden stops use the blurred copies made on the server.
- Voice: like a friend who just got back. Short, first person for sellers, plain words for money and rules. Fun goes in headlines, stickers and empty states, never in prices or legal text.

## Icons

**Lucide** (shadcn's set, package `lucide-react`), 2 px stroke, 20 px default. Stop categories: sleep `bed`, eat `utensils`, see `landmark`, do `ticket`, transport `train-front`, other `map-pin`. Also `lock`, `badge-check` (Trusted), `star`, `wallet`, `clock`, `calendar`, `languages`, `globe` (Online only), `zap` (Instant), `flag` (Report).

## Notes for other docs

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

- **Fonts:** Bricolage Grotesque is bundled with the frontend via Fontsource (one ~70 KB woff2), not loaded from Google Fonts.
- **Map labels:** MapLibre needs glyph files (PBF) for map labels. Use Protomaps' **Noto Sans** glyphs (they include Japanese/CJK) rather than Bricolage. Self-host them with the basemap tiles on S3 + CloudFront. Pins are drawn by our own layers, so no sprite sheet is needed beyond a few icons.
- **Map styles:** two style JSON files (light, dark) built from Protomaps' base layers with our `--map-*` colours. The app swaps the style when the theme changes.
