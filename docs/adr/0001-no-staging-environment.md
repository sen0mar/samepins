# 0001: No staging environment at launch

- **Date:** 21 Dec 2026
- **Status:** accepted

## Context
Staging was planned as a namespace on the single k3s node (t4g.small, 2 GB RAM). Prod alone is estimated at ~1.5–1.7 GB. Budget is ~€20/month and any new fixed cost must replace an existing one. One developer; rollback is a `git revert` (~2 min).

## Decision
No staging. Instead: a throwaway k3d cluster on every PR (real Helm chart, migrations, demo seed, Playwright smoke tests), prod deploys checked by a Helm smoke test through CloudFront with automatic rollback, and demo mode in prod for manual tries. Details: `docs/infra/ci-cd.md`.

## Alternatives
- **Staging namespace on the same node:** free, but staging pods could push the node out of memory and take prod down.
- **Staging scaled to 0, woken up for checks:** same memory risk while awake, extra hostname, CloudFront and secrets to maintain.
- **Second node or bigger instance:** new fixed cost (~€5–10/month) with nothing to replace it.

## Consequences
- AWS-specific settings (pod roles, CloudFront behaviours, S3 CORS, signed URLs, Lambda triggers) are first tested in prod; the smoke test and Terraform plans catch most problems quickly.
- Add staging back when a second developer joins or at Stage 2. Helm values per environment keep that a small change.
