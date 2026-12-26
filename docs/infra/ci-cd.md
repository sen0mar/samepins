# Infra: CI/CD (checks, build, release, deploy, rollback)

> Decided with the user on 21 Dec 2026 (CI/CD thread). This file owns: environments, workflows, the release flow, deploy order, rollback, CI speed, CI secrets and supply-chain checks. AWS roles used by CI: `security.md` "Machines (roles, never users)". Test levels: `tech-stack/practices.md` "TDD". Migrations: `database/operations.md`. ADRs: `adr/0001-no-staging-environment.md`, `adr/0002-release-pr-deploys.md`.

## Environments

- **Only prod on AWS, dev on the laptop** (Docker Compose, k3d). ~~staging = namespace on the same cluster~~ → **no staging** (decided 21 Dec 2026).
- **Instead of staging:**
  - **Throwaway cluster on every PR:** k3d on GitHub's arm64 runner installs the real Helm charts (postgres, then the app: `tech-stack/practices.md` "Docker & local dev") with the PR's images, runs the migration and demo-seed Jobs, then Playwright smoke tests against it.
  - **Smoke-tested prod deploys with automatic rollback** ("Deploy order").
  - **Demo mode in prod** (Stripe test mode, sample guides) for trying things by hand.
- **Why:** prod already uses ~1.5–1.7 GB of the node's 2 GB; staging pods could push it out of memory and take prod down. Solo developer, small deploys, ~2 min rollback.
- **Revisit:** when a second developer joins, or at Stage 2 (bigger node, RDS). Helm values per environment make it a small job.

## Workflows

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | every PR | Only what the PR touches (`turbo --affected` + path filters): lint, types, unit/component/API tests (Testcontainers), coverage gate (`tech-stack/practices.md` "TDD"), jscpd, knip, gitleaks, Trivy (dependencies + IaC), OpenAPI diff, `check-docs-map.mjs`, size-limit, Lighthouse CI, Storybook build, Playwright on Docker Compose (fake Stripe). When `apps/`, `packages/`, `lambdas/` or `deploy/` change: build arm64 images (not pushed) and run the **k3d deploy test**. A release PR only runs its own check ("Release PR"). These are `main`'s required checks |
| `terraform.yml` | PR touching `infra/`; push to `main` | PR: fmt, tflint, Trivy config, `plan` per changed stack posted as a PR comment (`gh-tf-plan`). `main`: `apply` per changed stack in order bootstrap → data → platform, behind the `terraform` GitHub Environment (manual approval, `gh-tf-apply`), one at a time (`concurrency`). **One exception** (decided 25 Dec 2026): a change to the backups bucket's policy is applied from the laptop with `AdminRole` (why: `security.md` "Data"). Until the pipeline works, ~~the user applies~~ → the agent applies reviewed plans (decided 25 Dec 2026) from the laptop and CI only plans |
| `build.yml` | push to `main` changing app, Lambda or chart code; or by hand ("Run workflow", 26 Dec 2026) | Build arm64 images (tag: "Versions and image retention"), Trivy (fails on fixable high/critical), SBOM, cosign signature, push to ECR; upload web assets to S3 `/assets/` (no `--delete`); upload source maps to Sentry, then leave them out of the public assets; publish new Lambda versions (alias not moved); open or update the **release PR** |
| `postgres-image.yml` | push to `main` changing `deploy/postgres/` | (26 Dec 2026) Builds the Postgres image without a cache, runs Trivy, pushes it to ECR as `release-<date>-<commit>` with its signature and SBOM (the same two jobs and actions as `build.yml`) and prints its address with its digest. Nothing in the cluster changes until a PR puts that address in Flux's files. It isn't part of a release, so it stays out of `build.yml`. The builds before the signature joined (up to `beb97b9`) have none |
| `release.yml` | push to `main` changing `deploy/releases/prod.yaml` (a merged release PR, or a revert of one) | Move each Lambda's `live` alias to the version in the release file; tag the images `release-<version>` in ECR; create the GitHub Release ("Versions and image retention"); upload Storybook to S3. Flux deploys the cluster side. **Built** (26 Dec 2026): the image labels and the GitHub Release (`scripts/release/{label-images,publish-release}.mjs`). The Lambda aliases join with the first Lambda, Storybook when it gets a place on the site. If a run fails, run it again within days: without its label ECR deletes an image 14 days after its build, even while it runs |
| `rollback.yml` | Flux sets a failed commit status on the ~~release commit~~ → released commit (`on: status`); or by hand ("Run workflow") | Opens the PR that puts the release before back in `prod.yaml`, so git matches what runs ("Rollback"). **Built** (26 Dec 2026) |
| `nightly.yml` | daily, early morning UTC | Terraform drift plan for `data` and `platform` (opens or updates an issue on drift); Playwright with **real Stripe test mode**; Trivy rescan of released images (new CVEs); delete web assets older than the last ~5 released builds |
| `scorecard.yml` | weekly | OpenSSF Scorecard (README badge) |
| Dependabot | weekly | npm, GitHub Actions, Docker base images, Terraform providers; grouped PRs |

**Built so far (21 Dec 2026):** `ci.yml` runs lint (Prettier + ESLint), typecheck, tests with the coverage gate (diff-cover on changed lines), jscpd (`.jscpd.json`), knip (`knip.json`), gitleaks and `check-docs-map.mjs`, each a required check on `main`; shared setup in `.github/actions/setup`. Dependabot covers npm and GitHub Actions (3-day cooldown, like pnpm's release-age guard) and skips major updates of `typescript` (until typescript-eslint supports 7.x) and `@types/node` (follows the Node version in `.nvmrc`). The other `ci.yml` checks join with the parts they check. The OpenAPI diff is a test in `apps/api` (22 Dec 2026). Dependabot also covers Docker base images (`deploy/postgres/`, `apps/*/Dockerfile`, `compose.yaml`; 22 Dec 2026); Terraform providers joined with `infra/` (25 Dec 2026). The `images (api|web)` jobs (22 Dec 2026) build the arm64 images on the arm64 runner (not pushed, GitHub Actions layer cache), run `scripts/check-image.mjs`, then Trivy on the image (fixable high/critical fail) and on its Dockerfile; a PR that changes nothing an image is built from skips the steps but stays green (`.github/actions/image-inputs`). The `k3d` job (22 Dec 2026) loads those images, scans the Postgres image and `deploy/` (Dockerfile and charts) with Trivy, runs `deploy/k3d/up.sh`, the Playwright smoke test (`apps/web/e2e/`, phone and desktop), `deploy/k3d/check-network.sh` and `deploy/k3d/report.sh` (pods and their memory, also after a failure). The demo-seed Job joins with the demo seed. Since 24 Dec 2026 every job has a time limit (`timeout-minutes`), `deploy/k3d/up.sh` checks that the images really loaded into the cluster (one retry, then it fails), and `pnpm check:pr` runs lint, types, duplication, dead code, docs map, tests and the coverage gate on the laptop with the same scripts as CI; the other jobs only run in CI. `terraform.yml` (25 Dec 2026) checks PRs touching `infra/`: fmt, validate, tests (`infra/test.sh`), Trivy, and that GitHub gets into AWS without keys; plan comments, tflint, apply and drift join in step 2.9. The `k3d` job also starts Flux and checks every file it would apply (`deploy/k3d/check-flux.sh`, 25 Dec 2026); there Flux reads nothing, so `main`'s cluster never lands in a PR's. Since 26 Dec 2026 it also lets that Flux install the charts from the internet (`deploy/k3d/check-charts.sh`) and proves who Traefik lets in (`deploy/k3d/check-traefik.sh`), and runs the nightly backup once (`deploy/k3d/check-backup.sh`). Last, `deploy/k3d/check-app.sh` deploys the PR's own commit with Flux from a release file like prod's: a first install that fails (it must stay), a good release, one whose smoke test fails, one that AWS refuses (both must roll back by themselves), then a good one again. A PR whose branch is older than this check must first be updated from `main`.

**`build.yml`** (26 Dec 2026) keeps the job that runs our build scripts and dependencies without AWS rights; the one that has them builds nothing:
- **`build (api|web)`:** the same build, checks and scans as `ci.yml` (shared in `.github/actions/app-image`) but without a cache, then the SBOM. The web app's files are taken out of the web image, so pages and files always come from one build.
- **`publish`:** first checks that its role can't replace or delete a file, uploads the JS and CSS (new files only), then pushes both images (`scripts/push-image.mjs`). An image gets its **tag last**, after its signature and SBOM: a tag in ECR never moves, so an image with a tag is complete, and a run that stopped halfway can run again.
- **`wait for the checks`, then `release PR`:** see "Release PR".
- **Still to join:** source maps to Sentry (step 2.10; until then the build makes none, and the upload skips `*.map`), Lambda versions (with the first Lambda).

## Release PR

- `main` is protected, so CI never pushes to it. After each build on `main`, a **GitHub App** (bot) opens or updates one PR, "release: <short SHA>", that changes only `deploy/releases/prod.yaml`: ~~image tags~~ → one commit, the image tags built from it (decided 26 Dec 2026, below) and Lambda versions. A GitHub App token is needed because PRs opened with the default workflow token don't trigger the required checks.
- Several merges to `main` before a release: the PR just points to the newest build.
- **A release is one exact commit** (decided 26 Dec 2026): the file names it, and the images **and the Helm chart** both come from it. So a merge that changes the chart changes nothing live until the next release, and a rollback brings back the old chart with the old images. Each image tag carries its digest (`<tag>@sha256:…`), so the cluster can only run that very image. How: Flux applies `prod.yaml` as it is (`deploy/flux/pieces/release.yaml`); the file makes Flux read that one commit of `main`, and the app's own deploy settings (`deploy/app/release.yaml`) come from there too. A commit that isn't on `main` is refused. So an ordinary PR may change all of these, and nothing moves until a release names its commit.
- **Only a commit whose checks are green on `main`** (decided 26 Dec 2026): two PRs can each be green and break together, so the bot waits for `ci.yml` on `main`. With a red check there is no release PR for that commit.
- **When its images have expired** (decided 26 Dec 2026; "Versions and image retention"): the PR says until which day it can be merged. After that, "Run workflow" on `build.yml` builds the newest commit again and updates the PR.
- **What the bot does** (`scripts/release/`): one commit on top of `main`, on its branch `release/prod`, made through GitHub's API. It never goes back to an older commit than the one proposed or released, and never merges. After a failed release it opens a second kind of PR ("Rollback"). GitHub has no "open but never merge" right: its two rights (Contents and Pull requests, write) would allow merging a green PR, so its key is only in the `build` Environment, for jobs from `main`.
- **Checks on a release PR:** `scripts/release/check-release.mjs` in the `k3d` job (the PR changes only that file, which holds a release and nothing else; its commit is on `main`, that commit's chart passes Helm lint and renders with its images), plus the secrets scan and the docs map. The other jobs skip. A PR that changes the release **and** something else fails, so no ordinary PR can carry a deploy along.
- **Merging the release PR approves the prod deploy of the app. The user merges it; agents never do.** The rest of the cluster (Flux itself and the pieces in `deploy/flux/`) changes as soon as any PR touching it is merged, and agents merge those like every other PR, once every check is green, also after launch (decided 25 Dec 2026). The checks are then the only guard, so the `deploy/k3d/check-*.sh` scripts must cover what is added there. `check-app.sh` refuses a piece that installs the app or adds settings to it. Later option: auto-merge for full continuous deployment.

## Deploy order

1. `build.yml` (on merge to `main`): images in ECR, assets in S3, new Lambda versions. Nothing live changes yet; cached HTML still finds the previous build's assets.
2. The user merges the release PR.
3. `release.yml` moves the Lambda aliases. Lambda changes follow the same **expand → contract** rule as migrations: they must work with the API version before and after.
4. Flux applies the `HelmRelease` `samepins`, once Traefik, External Secrets and the database are ready (`dependsOn` in the release file). Each step below has 6 minutes:
   1. `pre-upgrade` Job: migrations (`database/operations.md` "Migrations (zero downtime with 2 API replicas)"). Postgres is its own `HelmRelease`.
   2. API (`maxSurge: 0`) and `web` roll. Helm doesn't order them; that's safe because `/api/v1` changes are additive only.
   3. `post-upgrade` Jobs: demo seed; **CloudFront invalidation** of HTML paths (wildcards per route group, never `/assets/*`, `/photos/*` or `/tiles/*`; the list is `packages/shared/src/constants/page-paths.ts`), run under ~~the API's pod role, which may already invalidate~~ → its own role, `cdn-invalidation` (decided 26 Dec 2026, `security.md` "Machines"). The invalidation Job also runs on `post-rollback`, and waits until CloudFront is done (3 minutes at most), so the smoke test sees the new pages. Each wildcard counts as one of the 1,000 free paths a month; the Job adds its count to the API's "paths invalidated this month" metric, so the alert at 800 covers both (`backend/overview.md`).
   4. **Helm test = smoke test** through CloudFront: home page, a public guide page, `/api/health`, a map tile, a signed photo URL. Built (26 Dec 2026): `/api/health`, the home page and one of its scripts (`apps/api/src/smoke-test-job.ts`); the others join when they exist.
5. A failed migration, rollout, page clearing or smoke test: Flux remediation **rolls the Helm release back automatically**, after one try, and leaves it there until the release file changes (built 26 Dec 2026, 1–2 minutes on k3d). The first real release was live and tested 2 min 40 s after its merge. In step 2.8c it also alerts Discord, sets a failed commit status, and `rollback.yml` opens the revert PR.
6. **A failed first install** (the first release, or a new server) has nothing to go back to: what is there stays, and Flux tries once more after 5 minutes (decided 26 Dec 2026). If that fails too, it waits for a new release, or for us ("Rollback": try again). Rejected: trying forever, because Flux then removes the whole app between two tries.

## Versions and image retention

- **Release name = date + short commit ID**, e.g. `2027.01.15-a1b2c3d` (a rebuild of the same commit released on the same day gets `.2`). Readable, sorts by date, points to the exact code. Image tags and Sentry's release stay the git SHA; the date name is a label on top (`release-<name>` in ECR). A release that comes back through a rollback keeps its first name (26 Dec 2026). Its git tag is on `main`'s newest commit at that moment, not on the released commit, which the notes name: GitHub's default token can't tag a commit whose workflow files differ from `main`'s (26 Dec 2026). **One exception** (26 Dec 2026): images built by hand get `<git SHA>-<run ID>`, because a tag in ECR never moves; so read the commit from the first 40 characters.
- **Changelog:** `release.yml` creates a GitHub Release with notes generated from the commit titles since the previous release (hence the commit rule in `CLAUDE.md`).
- **Not release-please:** it opens its own bot PR, which would compete with the release PR; semantic versions only matter when others install the software.
- **ECR keeps the last 10 released images** per repository (tag `release-*`), so the running version and the 9 before it are always there for a rollback. **Never-released images** ~~(builds replaced by a newer one before the release PR was merged)~~ are deleted 14 days after the build, **including the one an open release PR points to** (25 Dec 2026): before a release PR older than that is merged, the images must be built again: run `build.yml` by hand. The Postgres image gets its `release-*` tag right at the build (26 Dec 2026): it changes rarely and isn't part of a release PR. So for Postgres the last 10 **builds** are kept, not the last 10 that ran: put each new build's address in Flux's files soon, or ten builds later the running one is gone and a new server can't download it. An image's signature and SBOM are stored next to it without a tag; ECR's rules don't count them, and ECR deletes them within a day after their image (checked 26 Dec 2026 with policy previews and AWS's docs). The rules are in `infra/data/registries.tf`. ~1–2 GB stored, ≈ $0.10–0.20/month, already in the cost table.

## Rollback

- **After a failed release** the cluster is normally already back on the release before; only git isn't. `rollback.yml` (26 Dec 2026, `scripts/release/propose-rollback.mjs`) opens "revert: release …, back to …" by itself, on the branch `rollback/prod`; **the user merges it**, like every release PR. Merging deploys the previous release once more, which changes nothing visible.
  - A status is only a hint, because anyone with the right to write statuses can start the workflow. It must come from Flux's own App and name the commit that is released now; everything else is read from `main`'s history. One open PR at most.
  - It never puts back a release that failed once: after two failures in a row (or when the release that came back fails too) the job fails, and a person chooses what to put back, with a revert by hand. Flux itself is then on the last release that worked.
  - **Discord wrote, but no PR came?** GitHub hears about each commit only once, so a commit that fails a second time starts nothing. Run the workflow by hand (Actions → Rollback → "Run workflow"): it does the same for the release that is on `main` now.
  - It uses the release bot's key, in the `build` Environment, where it already is. The job can't get an AWS role.
  - Before merging anything after a failure, check that the fix is in it: until then the newest build on `main` still holds what broke.
- **By hand** (a bad release that passed its smoke test): revert the release PR. `release.yml` moves the Lambda aliases back and Flux rolls the chart back (~2 min).
- **An open release PR conflicts after a rollback** (both change `deploy/releases/prod.yaml`): re-run the `release PR` job of its build, or wait for the next build. The bot then puts it on top of today's `main`.
- **The first release can't be reverted** (nothing to go back to; its check refuses it): fix it with a new release.
- **Try the same release again** (it failed because AWS or the internet was down): `deploy/flux/README.md` "Try a failed release again".
- **If the form of the release file ever changes,** the releases before the change can't be reverted to: the check on a release PR refuses the old form.
- **Migrations are never undone** (fix forward). Expand → contract keeps the previous app version working with the new schema, so going back one release is always safe; going back further may not be.
- Previous web assets stay in S3, previous Lambda versions stay published, previous images stay in ECR.

## Speed and cost

- **€0:** public repo, so GitHub Actions minutes are free, including arm64 runners (`ubuntu-24.04-arm`). Images build natively, without emulation.
- Only affected work runs (`turbo --affected`, path filters).
- Caches in GitHub's free Actions cache (10 GB per repo): Turborepo cache (not Vercel's remote cache), pnpm store, Docker layers (`type=gha`).
- `concurrency`: a newer push cancels the older run on the same PR, but on `main` every commit gets its checks (26 Dec 2026: the release PR waits for them); one build at a time; one release at a time; Terraform applies one at a time.

## Secrets in CI

- **AWS:** GitHub OIDC only, no stored keys (roles in `security.md`).
- **GitHub secrets, only three,** each in a GitHub Environment that only runs from `main`: the GitHub App private key and a Sentry auth token (source maps) in `build`, a Stripe **test-mode** key (nightly E2E) in `nightly`. How the Environments map to AWS roles: `security.md` "GitHub OIDC trust".
- **One GitHub credential in the cluster:** Flux needs to write commit statuses. A GitHub App or fine-grained token limited to *commit statuses: write* on this repo, stored in SSM `/rti/prod/*`, rotated yearly.
- App secrets stay in SSM (External Secrets), never in GitHub.
- Public repo: PRs from forks get no secrets and no OIDC; `pull_request_target` is banned; workflows from outside contributors need approval.

## Supply chain

- GitHub Actions pinned to full commit SHAs (Dependabot updates them); workflow `permissions:` read-only by default, raised per job.
- Base images pinned by digest; ECR tags immutable; the image tag starts with the git SHA ("Versions and image retention").
- Trivy fails CI on fixable high/critical issues (dependencies, images, IaC); ECR scan on push; nightly rescan of released images.
- SBOM (SPDX) per image, made by Trivy and attached as a signed attestation.
- **cosign keyless signing** (GitHub OIDC → Sigstore). Signatures are not checked inside the cluster yet: Kyverno needs RAM the node doesn't have. Revisit at Stage 1.
- CODEOWNERS on `.github/`, `infra/`, `deploy/`. Ruleset on `main`: PR only, required checks, no force-push.
- gitleaks in CI; OpenSSF Scorecard weekly.

## Lambdas

- **Terraform** creates each function, its trigger and its `live` alias, and ignores code and alias-version changes (`ignore_changes`). Triggers (S3 event, CloudFront tile origin) point at the alias.
- **CI** builds the code (esbuild, arm64 zip) and publishes a new version (`build.yml`, `gh-deploy`); the release moves the alias (`release.yml`, `gh-release`), so nothing changes in prod before the release PR is merged. Rollback = alias back to the previous version.
