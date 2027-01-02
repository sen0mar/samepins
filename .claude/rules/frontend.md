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
- Call the API only by address, `browserApi('get', '/api/v1/me', input)`: the types find the contract in `packages/shared` (`docs/frontend/architecture.md` "Typed client"). Never retype a schema.
- Zod stays out of public pages: what they load first may import a contract or a schema only as a type (`import type`).
- Server-rendered public HTML must be identical for every visitor. Personal parts load in the browser after hydration.
- Every user-facing string goes through i18n (EN/ES/IT/FR, `packages/i18n`).
- Every component gets a test with a `vitest-axe` check. Every `components/ui` and shared feature component gets a Storybook story (light + dark). Performance budgets: `docs/frontend/quality.md`.
- Browser security and cookies: `docs/frontend/platform.md`.
