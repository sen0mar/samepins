---
name: api-module
description: Create or extend a backend module (routes → service → repository) with TDD. Use when adding a domain module or endpoint to apps/api.
argument-hint: "[module name] [endpoint]"
---
# API module: $ARGUMENTS

Read the `docs/MAP.md` rows "API code" (area basics) and "New or changed API endpoint".

1. **Contract first:** add or extend `packages/shared/src/contracts/<module>.ts` (method, path, auth, params, query, body, response, all Zod). Take `z` from `../zod`, and add the contract to `allContracts` in `contracts/index.ts`: the web app and OpenAPI know only what is in there. Reuse existing schemas; never redefine one.
2. **Test → service.** Pure rules get unit tests (no DB). Service and route tests use real Postgres (Testcontainers); in-memory fakes only for external systems (Stripe, S3, SES, SQS, CloudFront), injected through `create<Module>Service({ repo, stripe, clock, ... })`. See `docs/backend/testing.md`.
3. **Repository:** Drizzle queries only, no business rules. Tested through route tests against real Postgres.
4. **Route test → route:** Supertest + Testcontainers. Cover the happy path, validation errors (problem+json `code`), auth (wrong user, demo account), and rate limit if the endpoint has one.
5. **Wire it** in `app.ts` (composition root). Export only through the module's `index.ts`.
6. Check that the OpenAPI output shows the endpoint and the response parses with its schema.

Folder past ~12 files → subfolders, each with its own routes/service/repository and `index.ts`.
