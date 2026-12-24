# Samepins (Real Trip Itineraries)

Marketplace where travellers sell the exact trip they took: day-by-day plan, map pins, prices, photos. EU buyers only, €5–50 per guide, platform keeps 20% of the price without VAT. Recruiter showcase and real product on ~€20/month of AWS. pnpm + Turborepo monorepo: React Router v8 (SSR) web, Express 5 API, Drizzle + Postgres/PostGIS, k3s on one t4g.small, Terraform, Flux.

## Always
- TDD: failing test first, then code, then refactor. `test:` commit before `feat:`.
- No duplicated knowledge: schemas, contracts, limits and constants live once, in `packages/shared`.
- Layers call downward only (routes → service → repository). Import only a module's or feature's `index.ts`.
- TypeScript strict, no `any`. Validate every input with Zod.
- Small files and functions (limits: `docs/tech-stack/practices.md`). A bigger app means more folders, not bigger files.
- Airy, easy-to-scan code: a blank line between functions, types, constants and other top-level blocks, and inside a function between its steps (setup, work, result) wherever it helps reading. Never squash code to save lines: blank lines don't count toward the size limits.
- Never decide an open question (`docs/*/open-questions.md`) or silently change a design doc: stop and ask.
- Nothing that adds a fixed monthly cost without the user's OK.
- Never read, write or commit secrets (`.env` and its variants, keys). `.env.example` is the exception: keep it up to date with every setting, always with an empty value.
- Answers to the user: brief, plain language, never skip important information.

## Where to look
`docs/MAP.md` lists exactly what to read for each part of the app, each code layer, each cross-cutting concern (security, money, privacy…) and each common action. Search it for what your task touches (`grep -n "Photos" docs/MAP.md`) instead of loading the whole file, and read only those rows.

`docs/*/handovers.md` files are history: already applied, never a to-do.

## How to work
- One session per task. `/clear` between unrelated tasks.
- Before building, check that what the task relies on is still true at its official source: versions, images, prices, limits, account features. Then ask the user every question at once.
- To add or change anything, follow the map's "Add or change something in the app" row. Keep the docs true: update every doc piece your change makes wrong. Record decisions with `record-decision`.
- Send wide searches to the Explore subagent and test runs to `test-runner`, so only their summary enters your context.
- Commits: one logical change each. Title: Conventional Commits, `type(scope): what changed`, imperative, ≤ 72 characters. Then a blank line and a short body: what changed and why, plus anything a reviewer must know (migrations, breaking changes, docs updated, follow-ups).
- Every change goes through a branch and a PR. Merge your own PR once every CI check is green, never with one red or pending.
- Run `pnpm check:pr` (CI's main checks) before opening a PR. Then stay with the PR: watch its checks in the background (`gh pr checks <number> --watch`) and fix or merge it before you end the task.
- In a git worktree, install with `pnpm install --frozen-lockfile --ignore-scripts`: a normal install points the shared git hooks at that worktree. Before you remove the worktree, remove the test containers it started: their label `dev.samepins.test-project` is a package folder inside it, e.g. `<worktree>/packages/db`.
- In a hand-over, check each open item again before you list it. Before a session is deleted, its lessons go in the notes or the docs.
- Never merge a release PR: merging it deploys to prod, so only the user does it (`docs/infra/ci-cd.md`).
- Commands: `pnpm install` (also installs the git hooks), `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm format`. Local dev: `cp .env.example .env` once and fill in the values, then `docker compose up -d`, `pnpm db:setup`, `pnpm dev`.
- Git hooks (`lefthook.yml`) format, lint, typecheck and check the docs map before each commit, then check the commit message and run the related tests (red allowed only on a `test:` commit). Never skip them (`--no-verify`): fix what they report.
