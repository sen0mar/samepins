# Frontend: implementation order

## Implementation order (frontend side of the backend's slices)

1. Scaffold `apps/web` (React Router framework mode, Tailwind v4 + `design/tokens.css`, shadcn, i18n, contract client, error map, Storybook), CSP, deploy the walking skeleton behind CloudFront.
2. Slice "buy a seeded guide": sign-in → preview page (SSR + `clientLoader`) → buy sheet → Stripe → reader with map.
3. Editor + uploads + publish.
4. Home, country, results, seller profile, sitemap, OG/hreflang.
5. Saved trips, reviews.
6. Google sign-in (with the in-app-browser fallback; moved here 21 Dec 2026, admins sign in with Google only), reports, DSA form, admin.
7. Demo, account deletion, ~~Google sign-in (with the in-app-browser fallback)~~ (moved to step 6, 21 Dec 2026).
8. Lighthouse/size budgets enforced, accessibility audit, k6 with the backend.
