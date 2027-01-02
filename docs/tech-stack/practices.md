# Tech stack: development practices and first setup

## Development practices

### TDD

- **Red → green → refactor** for every feature~~, visible in history (`test:` commits before `feat:`)~~ → with the test and its code in one commit (decided 30 Dec 2026: a commit per step made 516 commits by phase 3, and nobody read them one by one). Watch the test fail for the right reason before you write the code. ~~A~~ → When a red step is worth committing in a big PR, a `test:` commit adds the failing tests plus stubs that throw "not implemented", so typecheck passes; the hook lets it through ("Workflow").
- **Test levels:**

| Level | Tools | What |
|---|---|---|
| Unit | Vitest | Services, hooks, helpers. No DB |
| Component | Vitest + Testing Library + MSW | User-visible behaviour, not internals |
| API | Supertest + Testcontainers | Real HTTP against real Postgres + PostGIS |
| E2E | Playwright | Critical journeys: sign up, publish a guide, buy, view a bought guide. Built (1 Jan 2027): sign up, buy and read (`infra/ci-cd.md` "The browser journey") |
| Load | k6 | Before launch (architecture) |
| Accessibility | `vitest-axe` in component tests | Every component (frontend thread) |
| Bundle size and page speed | `size-limit` + Lighthouse CI | Every PR (frontend thread) |

- Tests sit next to the code (`x.ts` + `x.test.ts`). Shared builders and fakes live in `packages/test-utils`.
- CI requires ≥ 80% coverage on changed code, as a safety net rather than a goal.

### Code size and quality limits (ESLint; blank lines and comments not counted)

ESLint + Prettier replaces Biome, which lacks size and boundary rules. `packages/config/src/eslint/limits.js` enforces the numbers below; this table stays as the readable policy (user decision, 21 Dec 2026), so **change both together**. Warnings run as `soft/<rule>`, errors as the core rule. Plugins: typescript-eslint (strict, no `any`), react-hooks, jsx-a11y, **eslint-plugin-boundaries** (import rules), eslint-comments, **eslint-plugin-better-tailwindcss** (Tailwind class/layout rules). ~~react-hooks, jsx-a11y and better-tailwindcss join the preset with `apps/web`~~ → joined in step 1.4 for files under `app/` (`packages/config/src/eslint/react.js`, with the layout bans from `frontend/platform.md` "Responsive scaling"); the boundaries layer order (routes → service → repository, routes → features → components) joins with the apps.

| Rule | Warning (flag in PR, keep only if justified) | Error (CI fails) |
|---|---|---|
| Source file | > 250 lines | > 400 lines |
| Component file | > 150 lines | > 250 lines |
| Function / component | > 50 lines | > 80 lines |
| Complexity | > 10 | > 15 |
| Parameters | > 3 | > 4 (use an object) |
| Nesting depth | > 3 | > 4 |
| Duplication (jscpd) | — | ≥ 10 lines / 70 tokens |
| Dead code (knip) | — | unused files, exports, deps |

- **Exempt from size limits:** generated files (migrations, OpenAPI, shadcn), DB schema files, locale files, config.
- **Tests:** no function limit; 500-line file limit, then split by behaviour.
- **Exceptions:** `eslint-disable` only with a written reason (enforced).
- **DRY means no duplicated *knowledge*:** code that only looks alike but changes for different reasons stays separate.

### Scaling the structure

The app is expected to grow from ~200–300 source files (~20k lines) at launch to 500–700 (~50–60k) in year 1–2, and 1,000+ (100–150k) when mature. A bigger app means more folders, not bigger files:
- **> ~12 files in a folder → group into subfolders** (e.g. `modules/guides/publishing/`, `pricing/`, `preview/`, each with routes/service/repository).
- Every subfolder exposes only its `index.ts`; boundaries are enforced at every level.

### Workflow

- Conventional Commits (commitlint); title + short body, rule in `CLAUDE.md` "How to work". **One PR = one commit on `main`** (decided 30 Dec 2026): squash is the only merge method, and the commit takes the PR's title and description. No git hook sees those, so CI's `lint` job checks the title.
- **Auto-merge** (decided 30 Dec 2026): GitHub merges a PR once its required checks are green, so nobody waits for them. Never on a release PR (`infra/ci-cd.md` "Release PR").
- Lefthook (`lefthook.yml`) pre-commit: Prettier on staged files, lint and typecheck of affected packages, `check-docs-map.mjs` when `docs/` or `design/` change; commit-msg: commitlint (`packages/config/src/commitlint/`), then the related tests (`scripts/related-tests.mjs`). ~~Related tests in pre-commit~~ → in commit-msg, because a `test:` commit (the red step) may fail them; every other commit must be green (decided 22 Dec 2026: a blocking pre-commit test run made red commits impossible without skipping hooks).
- PR checks: tests, lint, types, jscpd, knip, gitleaks, Trivy (full list, release flow and deploys: `infra/ci-cd.md`). PR template with a definition-of-done checklist.
- kebab-case file names, PascalCase components.
- ADRs in `docs/adr/`.
- **Code is the source of truth once written** (decided 21 Dec 2026): contracts, DB schema and Terraform/Helm hold exact shapes and values; when a part is built, the docs swap those details for pointers to the code and keep only the why, flows, rules, security reasoning, costs and runbooks.
- **Decisions live in the repo** (decided 21 Dec 2026): each decision goes in the doc that owns the topic, big technical ones also get an ADR, and git history replaces backup copies. Notes outside the repo are only for temporary hand-offs between threads.
- `node scripts/check-docs-map.mjs` runs in CI and in the pre-commit hook when `docs/` changes: every `docs/MAP.md` reference must exist and every doc must be reachable (decided 21 Dec 2026).

### Docker & local dev

- **Images:** multi-stage builds. The build stage runs on the CI runner's own platform (`--platform=$BUILDPLATFORM`) and the final stage is arm64 `node:24-alpine`, non-root, read-only FS. The API is bundled with tsup. Target < 100 MB per image (compressed, as the registry stores it and the node pulls it: the `node:24-alpine` base alone is ~63 MB compressed, ~160 MB unpacked). GitHub's free arm64 runners ~~are an option~~ → are used (public repo; decided 21 Dec 2026). Built (22 Dec 2026): `apps/api/Dockerfile` and `apps/web/Dockerfile` (build from the repo root), checked by `scripts/check-image.mjs` (arm64, numeric non-root user, size, starts read-only with all capabilities dropped); measured api 64.3 MB, web 70.8 MB (2 Jan 2027: web 81.4 MB, after 99.4). In `apps/web`, a package that the server never imports (the map, the font) is a `devDependency`: the build needs it, the image doesn't. The runtime stage runs `apk upgrade` (Alpine fixes land before a new node image) and drops npm, npx, corepack and yarn (install tools, a common CVE source). The API image also runs the migration Job (`node dist/migrate.js`).
- **k8s:** one Helm chart (web, api, jobs) with values per environment, deployed by a Flux `HelmRelease`. **Postgres has its own chart**, installed before the app chart (decided 22 Dec 2026; Flux: the app waits for it, `infra/ci-cd.md` "Deploy order"). Why: the database Jobs must run before the app's pods (`pre-install`/`pre-upgrade` hooks); with Postgres in the same chart they would run before Postgres exists on the first install, and the API pods would never become ready without their database roles. Upgrading or removing the app never touches the database. Built (22 Dec 2026): `deploy/charts/samepins` (web, api, the `db-bootstrap` and `db-migrate` Jobs, ingress, NetworkPolicies) and `deploy/charts/postgres`; the values and manifests there are the source of truth.
- **Local dev:** `pnpm dev` (hot reload) + Docker Compose (`compose.yaml`: Postgres/PostGIS from `deploy/postgres/`, MinIO for S3, ElasticMQ for SQS). MinIO stopped publishing Docker images in 2025, so Compose uses the Pigsty community build `pgsty/minio` (same software, console included; decided 22 Dec 2026). Use **k3d** to test the Helm chart before pushing infra changes: `deploy/k3d/up.sh` builds the images and installs both charts (the same script runs in CI), `deploy/k3d/report.sh` shows the pods and their memory, `pnpm --filter @samepins/web e2e` runs the smoke test against it (http://127.0.0.1:8080) and `deploy/k3d/check-network.sh` proves the NetworkPolicies block what they must. `deploy/e2e/up.sh fake` starts the app for the purchase journey in a browser (`infra/ci-cd.md` "The browser journey", 1 Jan 2027). Old test databases, cluster builds and volumes pile up in Docker: the skill `docker-cleanup` lists what can go and deletes only what you agree to.
- **Local settings (`.env`):** `.env.example` (committed) lists every setting the app and Compose read, each with an **empty value** and a comment saying what goes there; it never holds a value, not even a local default. Each developer copies it to `.env` (git-ignored) and fills in their own values before the first `docker compose up`. Agents keep `.env.example` up to date but never read or write `.env` or any other `.env.*` file (`.claude/settings.json` deny rules; decided 22 Dec 2026).

## First setup steps (when coding starts)

1. Scaffold the monorepo and `packages/config` (ESLint/Prettier/Vitest/tsconfig presets with the limits above).
2. Write `CLAUDE.md` with these rules.
3. Set up the CI skeleton (lint, types, tests, jscpd, knip, gitleaks) before any feature code.
4. Add the `LICENSE` file.
