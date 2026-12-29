---
paths:
  - "infra/**"
  - "deploy/**"
  - "lambdas/**"
  - ".github/**"
  - "**/Dockerfile"
---
# Infra rules

What to read for a task: its row in `docs/MAP.md`.

- Budget is ~€20/month. Anything with a fixed monthly cost needs the user's OK first (`docs/infra/overview.md` has the cost table).
- Least privilege: one IAM role per machine and per pod, never IAM users or stored keys. CI uses GitHub OIDC.
- Photo privacy (Lambda): strip EXIF/GPS before writing `photos/`, send GPS only in the private SQS message, delete the original (Photos row in `docs/infra/decisions-app.md`).
- Secrets live in SSM, never in git, images, Helm values or logs.
- Terraform: run `plan` freely. Only GitHub applies `data` and `platform`, after the user's approval on GitHub (user's decision, 26 Dec 2026). Never give that approval, and never bypass it: not with a token, a browser, `AdminRole` or a changed setting.
- `bootstrap`, the backups and the audit log are applied from the laptop, each time with the user's OK: show the plan, wait for a yes, apply exactly that plan (`infra/README.md` "Run a stack"; why: `docs/infra/ci-cd.md` "Terraform").
- A database restore also needs a few steps from the laptop (disks, the state of `data`, starting the server), each time with the user's OK: `infra/README.md` "Restore the database".
- Stop and ask before a `destroy`, and when a plan does more than intended, takes the site down, deletes data or adds a cost.
- Test Helm and k8s changes on k3d before pushing. Flux deploys from git.
- Images are arm64, non-root, read-only filesystem, multi-stage (`docs/tech-stack/practices.md`).
