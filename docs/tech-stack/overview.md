# Tech stack & development practices: summary for the hub

> **Status: FINAL. Agreed with the user on 19 Dec 2026.**
> **Updated 20 Dec 2026 from the backend thread (`docs/backend/`):** added `packages/emails` and `packages/i18n`; route contracts live in `packages/shared/src/contracts`.
> **Updated 20 Dec 2026 from the frontend thread (`docs/frontend/`):** Storybook from the first component (deployed next to "How it's built"); added `@fontsource-variable/bricolage-grotesque`, `exifr` + `piexifjs` (keep EXIF in desktop HEIC conversions), `vitest-axe`, `size-limit`, Lighthouse CI, `eslint-plugin-better-tailwindcss`; React Router lazy route discovery off; `design/` folder (tokens, mockups) in the repo.
> Built on the final AWS architecture (`docs/infra/`): one k3s t4g.small node (arm64, 2 GB RAM), React assets on S3 + CloudFront, Lambdas for photos and map tiles, Postgres + PostGIS, ~€20/month.

## Frontend

| Area | Decision | Why |
|---|---|---|
| Framework | **React 19 + React Router ~~v7~~ → v8 (framework mode) on Vite** (v8 is the current major since June 2026; decided 22 Dec 2026, step 1.4); lazy route discovery off (`routeDiscovery: { mode: "initial" }`) | SSR for public routes, client-only for app routes; Express as the SSR server |
| Server data | **TanStack Query** (+ React Router loaders for SSR pages) | Caching, retries, loading states |
| Local state | **Zustand** (guide editor only); plain React state elsewhere | Tiny; no global store needed |
| UI | **Tailwind CSS v4 + shadcn/ui (Radix)**; font Bricolage Grotesque self-hosted via **`@fontsource-variable/bricolage-grotesque`** | Accessible, fast to build, components owned in the repo; no Google Fonts request |
| Forms | **React Hook Form + Zod** | Same Zod schemas as the API |
| Maps | **MapLibre GL JS via `react-map-gl`**, self-hosted Protomaps tiles, own style | Decided in the architecture |
| i18n | **react-i18next**; language in the URL (`/es/…`, `/it/…`, `/fr/…`, EN default) + `hreflang` | Each language indexed separately; also used for emails. Guides stay in the seller's language (machine translation later) |
| HEIC photos | Upload field accepts only JPEG/PNG/WebP, so **iOS Safari converts HEIC → JPEG itself**; `.heic` files from desktop are converted in the browser with **`heic-to`** (WASM), and **`exifr` + `piexifjs`** copy the EXIF into the converted JPEG (otherwise it gets "no camera EXIF" flags and loses the GPS suggestion) | Lambda's `sharp` can't decode iPhone HEIC (HEVC) |

## Backend

| Area | Decision | Why |
|---|---|---|
| Runtime | **TypeScript, Node.js 24 LTS, Express 5** | Current stable versions. TypeScript is pinned to 6.0 until typescript-eslint supports 7.x (21 Dec 2026); versions live once in the pnpm catalog (`pnpm-workspace.yaml`) |
| DB access | **Drizzle ORM + drizzle-kit migrations** | Light (no engine binary), close to SQL (PostGIS), supported by Better Auth |
| API style | **REST + Zod schemas in `packages/shared`; OpenAPI generated from them** (`zod-openapi`, Scalar UI) | Recognisable, docs never drift from code |
| Sign-in | **Better Auth**: Google, ~~email OTP (codes via SES)~~ → email + password (hashed with **Argon2id** via ~~`@node-rs/argon2`~~ → Node's own `crypto.argon2`, 30 Dec 2026, leaked-password check ~~with the `haveIBeenPwned` plugin~~ → of our own (30 Dec 2026), email verified by a 6-digit code via SES, reset links; 21 Dec 2026, `adr/0003-passwords-and-google-sign-in.md`), account linking, anonymous plugin (demo button), ~~captcha plugin (Turnstile), built-in rate limits~~ → our own Turnstile check and rate limits (30 Dec 2026, `backend/auth.md` "Library"); sessions in Postgres | Covers every architecture sign-in requirement; Lucia is deprecated |
| Background work | **SQS consumer inside the API** (photo-ready); **pg-boss** for app jobs (emails, retries); **k8s CronJobs** for schedules | No Redis, which saves RAM |
| Logging | **pino + pino-http** (JSON, request IDs) | Architecture decision |
| Rate limiting | **Traefik** per IP + **express-rate-limit with a Postgres store** for per-account limits | Works across 2 replicas without Redis |
| Emails | **React Email** templates → SES, translated with i18next | Same React skills |

## Lambdas

**Node.js 24, TypeScript, arm64, bundled with esbuild.** They import message schemas/types from `packages/shared`, so the API and the Lambdas can't drift apart. The photo Lambda uses `sharp`. The tiles Lambda ~~is based on Protomaps' open-source Lambda~~ → is our own small one, on Protomaps' library `pmtiles` (31 Dec 2026: theirs also handles formats and addresses we don't use).
