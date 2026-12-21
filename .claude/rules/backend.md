---
paths:
  - "apps/api/**"
  - "packages/shared/**"
  - "packages/emails/**"
---
# Backend rules

What to read for a task: its row in `docs/MAP.md`.

- Module = `<domain>.routes.ts` (HTTP + validation) → `.service.ts` (rules) → `.repository.ts` (Drizzle). Modules use other modules' services only, through `index.ts`. Import levels: `docs/backend/modules.md`.
- Dependencies come in through factory functions (`createXService({ repo, clock })`), wired once in `app.ts`. No DI framework.
- Every endpoint implements a route contract from `packages/shared/src/contracts/`. Never write a request or response shape twice.
- Responses are parsed by their Zod schema in production too: the schema is the allowlist that stops hidden data leaking.
- Errors: RFC 9457 problem+json with a stable `code`, through the single error handler.
- Client IP: only `req.clientIp` (from `CloudFront-Viewer-Address`). `req.ip` is banned.
- `/api/v1` changes are additive only.
- Money, Stripe, webhooks, refunds: follow `docs/backend/stripe.md` and `docs/backend/flows.md` exactly. Amounts come from `computeSaleSplit` in `packages/shared`.
- Security: also check `docs/backend/auth.md`, `docs/backend/cross-cutting.md` (rate limits, OWASP list) and `docs/infra/security.md`.
