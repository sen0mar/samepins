---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/e2e/**"
  - "packages/test-utils/**"
---
# Testing rules

Test levels and tools: `docs/tech-stack/practices.md` ("TDD"). Backend: `docs/backend/testing.md`. Frontend: `docs/frontend/quality.md` ("Testing").

- Write the test first and watch it fail for the right reason.
- Test behaviour the user or caller sees, not internals.
- Services and routes run against real Postgres (Testcontainers). Fakes only at the system edge (Stripe, S3, SES, SQS), with MSW for HTTP.
- Builders and fakes live in `packages/test-utils`. Never copy one into a test file.
- Each requirement of the task maps to at least one test.
