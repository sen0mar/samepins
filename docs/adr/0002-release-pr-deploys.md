# 0002: Deploys go through a release PR, checked by a Helm smoke test

- **Date:** 21 Dec 2026
- **Status:** accepted; refined on 26 Dec 2026 (a release names one exact commit, for the images and the chart): `infra/ci-cd.md` "Release PR"

## Context
Flux deploys from git, so a new image tag must be committed. `main` is protected: nothing merges without passing checks. The k8s API is private, so CI cannot see when a rollout finishes, clear CloudFront's HTML cache afterwards or test the result.

## Decision
- After each build on `main`, a GitHub App opens or updates one **release PR** that changes only `deploy/releases/prod.yaml` (image tags, Lambda versions). Merging it, by the user, approves the prod deploy.
- Inside the cluster: Helm `pre-upgrade` migrations, rollout, `post-upgrade` CloudFront invalidation (also `post-rollback`), then a **Helm test smoke test** through CloudFront. On failure Flux rolls the release back and a workflow opens a revert PR.
- Lambda code is published by CI as versions; the release moves a `live` alias. Terraform ignores code and alias versions.

## Alternatives
- **CI pushes tag bumps straight to `main`:** needs a hole in branch protection.
- **Flux image automation** (Flux watches ECR and commits): also needs a bypass on `main`, adds controllers and RAM, and gives no approval step.
- **CI waits for the rollout and tests it:** needs access to the private k8s API.
- **Terraform deploys Lambda code:** every code change would need a Terraform apply.

## Consequences
- One manual click (merge) per prod release; it can become auto-merge later.
- Rollback = revert the release PR. Migrations stay (forward-only), so only one release back is guaranteed safe.
- The GitHub App's private key is one of three secrets stored in GitHub; Flux needs one narrow GitHub credential (commit statuses only) to report failures.
- Build and release use separate AWS roles, so a build on `main` can't change prod Lambdas.
