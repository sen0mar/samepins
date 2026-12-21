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
- Terraform: run `plan` freely. Before `apply` or `destroy`, show the plan summary and get the user's explicit yes (the tool also asks).
- Test Helm and k8s changes on k3d before pushing. Flux deploys from git.
- Images are arm64, non-root, read-only filesystem, multi-stage (`docs/tech-stack/practices.md`).
