# Infra: security

## Security

**Rules:** least privilege everywhere; no long-lived credentials wherever possible. The AWS account ID may appear in this public repo and in CI logs where something needs it (image addresses, role names, plan comments; decided 25 Dec 2026): it gives no access by itself, and hiding it would complicate every later step. Where Terraform can look it up, the code doesn't write it.

**People**
- Root: MFA, no access keys, billing/account settings only.
- Your IAM user in group `Admins`, ~~whose policy only allows assuming roles **with MFA**~~ → which only allows assuming two roles **with MFA** (policy `AssumeRolesWithMfa`) and signing in from the command line (AWS's `SignInLocalDevelopmentAccess`, which `aws login` needs; 25 Dec 2026): `ReadOnlyRole` (daily) and `AdminRole` (changes, 1 h sessions). The user, the group and both roles were made by hand, not by Terraform: Terraform needs `AdminRole` to run. Future `Developers` group → `ReadOnlyRole` + limited developer role.
- **What `ReadOnlyRole` can't read** (decided 25 Dec 2026): secret values (SSM, Secrets Manager; `infra/bootstrap/read-only-access.tf`), the contents of the backups bucket, and original photos (`incoming/*`, they hold GPS positions). The bucket rules are in `infra/data/buckets.tf`; the photo queue needs its own when it is built (`ReadOnlyAccess` can read SQS messages). Names stay visible and `AdminRole` still reads them. `gh-tf-plan` has the same limits. The Terraform state stays readable, because a plan needs it, so **no secret may ever go into the state**.
- CLI/Terraform on the laptop: `aws login` (AWS CLI ≥ 2.32, Nov 2025): 15-min auto-refreshing credentials, no access keys. The session keeps the MFA of the browser sign-in, so it passes the roles' MFA condition (tested 25 Dec 2026). Profiles: `samepins` (the sign-in), `samepins-readonly` and `samepins-admin` (the two roles, with `samepins` as `source_profile`). Terraform can't use the two role profiles itself: it gets the role's temporary credentials from `aws configure export-credentials` (`infra/README.md` "Run a stack").
- Not IAM Identity Center: using it to sign in to the account needs an AWS Organization, which would wipe the free credits. Revisit later.

**Machines (roles, never users)**

| Who | Role | Only allowed to |
|---|---|---|
| k3s node | `k3s-node` | pull our images from ECR, SSM sessions (its own policy: AWS's ready-made one also reads every SSM secret) |
| API pod | `api` | presign photo-bucket URLs, read the SQS "photo ready" queue, send via SES, **create CloudFront invalidations** (our distribution only), **delete objects in `photos/*` and `incoming/*`** (erasure, orphan cleanup) |
| Web (SSR) pod | none | no AWS access; talks only to the API inside the cluster |
| Map Lambda | `map-tiles` | read the world map file only |
| Photo Lambda | `photo-processor` | read + delete `incoming/*`, write `photos/*`, send to the SQS queue |
| Backup job | `backup` | **put** into backups bucket (no read/delete) |
| External Secrets | `external-secrets` | read SSM `/rti/prod/*` |
| cert-manager | `cert-manager` | create/delete `_acme-challenge` TXT records in our Route 53 zone only (DNS-01) |
| GitHub deploy | `gh-deploy` | ~~push ECR, sync site to S3, update the photo Lambda code, invalidate CloudFront; `main` branch of our repo only~~ → (21 Dec 2026, `ci-cd.md`) `build.yml` only: push ECR, upload new files to `assets/*` (no delete), publish new versions of every Lambda (photo, tiles, V1 share image) without moving their alias. CloudFront invalidation moved to an in-cluster Job using the `api` role |
| GitHub release | `gh-release` | (21 Dec 2026) `release.yml` and the nightly cleanup only: move each Lambda's `live` alias, mark images released in ECR, upload Storybook, delete `assets/*` older than the last ~5 releases |
| GitHub TF plan | `gh-tf-plan` | read-only, on PRs (~~only~~ → + the nightly drift plan, 21 Dec 2026) |
| GitHub TF apply | `gh-tf-apply` | apply, only after manual approval (GitHub Environment) |

- **GitHub OIDC trust** (21 Dec 2026): jobs that use a GitHub Environment get the subject ~~`repo:<owner>/<repo>:environment:<name>`~~ → `repo:sen0mar@223242415/samepins@1505161514:environment:<name>` (corrected 24 Dec 2026: GitHub puts the owner and repo ID numbers in the subject of repos created after 15 July 2026, and AWS refuses a role whose trust policy has the old format), so each GitHub role trusts only its own Environment (`build` → `gh-deploy`, `release` + `nightly` → `gh-release`, `terraform` → `gh-tf-apply`), and those Environments only run from `main`. `gh-tf-plan` trusts PR subjects (same prefix, then `:pull_request`) and the `nightly` Environment. Forks get no OIDC token. AWS adds two checks of its own (25 Dec 2026): a job of an Environment must run from `main` (GitHub creates a missing Environment without protection), and a PR job must be started by the repo owner (`actor_id`). Every PR touching `infra/` checks that it gets `gh-tf-plan` and that the other three roles refuse it (`terraform.yml`). The roles are in `infra/bootstrap/github-oidc.tf`; `gh-deploy`, `gh-release` and `gh-tf-apply` have no rights until the steps that use them. The four Environments were made by hand: only `main`, and `terraform` waits for the owner's approval.
- Per-pod roles via **self-hosted IRSA on k3s** (service-account issuer keys published to S3, IAM OIDC provider trusts them); pods blocked from the node role. The keys' public address is `https://samepins.com/cluster-identity` (decided 25 Dec 2026): served by CloudFront from the private site bucket, because the account blocks public buckets. Each new server makes new keys, so they must be published again whenever it is replaced. Pods can't get the node role: answers of the metadata service stop at the server (hop limit 1). Only a pod on the host network could, which Pod Security "restricted" forbids.

**Network:** only 443, only from CloudFront (+ secret header); no SSH (SSM); private k8s API; **IMDSv2 required**; Shield Standard (free) on CloudFront and the EIP.

**Data:** account-wide **S3 Block Public Access**; encryption at rest (S3, EBS, SSM, AWS-managed keys) and in transit (HTTPS); **S3 Object Lock on backups (30 days, governance mode; decided 25 Dec 2026)** against accidents and ransomware: nobody can delete a backup early except `AdminRole`, on purpose (the bucket policy refuses every other role). `gh-tf-apply` never gets the right to change that policy, so a hijacked CI job can't unlock or read backups: such a change is applied from the laptop with `AdminRole` (decided 25 Dec 2026). Compliance mode would stop `AdminRole` and root too, but a wrong or huge file would then stay, and cost, for 30 days with no way out; it can still be chosen for new files before launch. Only `AdminRole` can read a backup; Postgres cluster-internal only; Terraform state bucket private, versioned, encrypted.

**Kubernetes:** ~~`prod`/`staging` namespaces~~ → `prod` namespace only (no staging, `ci-cd.md`, 21 Dec 2026), RBAC, NetworkPolicies (web → API, only API → Postgres), Pod Security "restricted" (non-root, read-only FS, limits), k3s `--secrets-encryption` (secretbox, from the first start), Trivy in CI + ECR scan on push + Dependabot (CI supply-chain checks: `ci-cd.md` "Supply chain").

**Detection & audit:** CloudTrail to S3 (one trail for all regions, kept 1 year; a second trail would cost money) and IAM Access Analyzer (free, external access only), both in `infra/data/audit.tf`; GuardDuty 30-day trial, keep or drop based on its cost estimate; Budgets alerts double as abuse detection. **CloudFront request alarm** (CloudWatch, free) at 5M and 8M requests a month. **Bot-flood switch:** an off-by-default Terraform variable (`enable_waf`) adds AWS WAF rate limiting to CloudFront (~$5–7/month, only while on).

**App security** (sign-in library, sessions, rate limiting, validation, Stripe webhooks, OWASP): backend thread. Architecture-level sign-in decisions are in the **Sign-in** row of `decisions-app.md`.
