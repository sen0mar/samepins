---
paths:
  - "apps/web/**"
  - "packages/i18n/**"
  - "design/**"
---
# Frontend rules

What to read for a task: its row in `docs/MAP.md`.

- `routes/` are thin: load data and assemble features, no logic. Logic lives in hooks; components only display.
- Import a feature only through its `index.ts`. Level 2 features may use level 1; same-level imports and cycles fail lint (`docs/frontend/architecture.md`).
- One component per file. UI primitives come from `components/ui` (shadcn). Use design tokens, never raw colours or sizes.
- Call the API only through `api(contract, input)` with contracts from `packages/shared`. Never retype a schema.
- Server-rendered public HTML must be identical for every visitor. Personal parts load in the browser after hydration.
- Every user-facing string goes through i18n (EN/ES/IT/FR, `packages/i18n`).
- Every component gets a test with a `vitest-axe` check. Every `components/ui` and shared feature component gets a Storybook story (light + dark). Performance budgets: `docs/frontend/quality.md`.
- Browser security and cookies: `docs/frontend/platform.md`.
