# Tech stack: repository layout

## Repository

**Public monorepo** (pnpm workspaces + Turborepo). `LICENSE` = "Copyright © 2026 <owner>. All rights reserved." (no open-source license for now; can be relaxed later). Add a CLA bot before accepting outside contributions. gitleaks in CI.

Why a monorepo even with several containers: each app has its own Dockerfile/image/tag and deploys independently. `turbo prune --docker` gives each image a minimal build context, and CI rebuilds only what changed. Shared schemas need no package publishing, and one PR covers an API + frontend change.

```
apps/
  web/                React Router + Vite (SSR + browser app)
  api/                Express API
lambdas/
  photo/              photo processing (sharp)
  tiles/              map tile server
packages/
  shared/             Zod schemas, types, constants, pure helpers; route contracts in src/contracts
  emails/             email templates (SES), rendered per locale
  i18n/               locale files shared by web and emails (EN/ES/IT/FR)
  db/                 Drizzle schema + migrations
  test-utils/         test data builders, fakes, Testcontainers setup
  config/             tsconfig, ESLint, Prettier, Vitest presets
deploy/               charts/samepins (web, api, jobs) + charts/postgres + k3d/ (throwaway cluster) + e2e/ (the app on Docker Compose, for the browser journey) + flux/ (Flux and what it runs: its README) + postgres/ (our Postgres + PostGIS image) + one folder per cluster piece (traefik/, cert-manager/…)
compose.yaml          local services for `pnpm dev` (Postgres, MinIO, ElasticMQ)
infra/                Terraform (bootstrap / data / platform / modules)
docs/                 summaries + adr/
design/               visual identity: tokens.css, README, mockups
CLAUDE.md             the rules in `practices.md`, for every coding session
```

Workspace packages are named `@samepins/<folder>` and export their `src/index.ts` directly (no build step for internal packages). Each package's `eslint.config.js`, `tsconfig.json` and `vitest.config.ts` extend `packages/config`; tool versions are set once in the pnpm catalog.

Future apps slot in without restructuring: `apps/admin`, `apps/mobile` (React Native, reusing `packages/*`).

### Frontend layout (by feature)

```
apps/web/app/
  routes/             thin pages: load data, assemble features, no logic
  features/<name>/    components/ hooks/ api/ index.ts  (only index.ts is importable)
  components/ui/      shadcn primitives
  components/layout/  Header, Footer, PageShell
  lib/                API client, i18n, formatting
  locales/            ~~en/ es/ it/ fr/~~ moved to packages/i18n (shared with emails)
```
One component per file; logic in hooks, components only display. Import rules: routes → features → components/lib; never into another feature's internals. Storybook from the first component (user decision, frontend thread).

### Backend layout (by domain module)

```
apps/api/src/
  modules/<domain>/   <domain>.routes.ts (HTTP + validation) → .service.ts (business rules) → .repository.ts (Drizzle)
  shared/             errors + single error handler, auth middleware, validate(), logger, config (env checked by Zod)
  jobs/               SQS consumer, pg-boss workers
  app.ts              builds the Express app (testable without listening)
  server.ts           starts it (through start.ts, testable)
```
Layers only call downward. Modules talk only through services, never another module's repository. No DI framework: factory functions take dependencies (`createGuidesService({ repo, clock })`) so tests inject fakes.
