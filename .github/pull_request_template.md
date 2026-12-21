## What was built

## How to see it working

## What to learn from it

## Definition of done
- [ ] Tests came first (`test:` commit before `feat:`/`fix:`) and pass; CI is green.
- [ ] Inputs validated with Zod; no `any`; layers call downward; imports only through `index.ts`.
- [ ] Shared schemas, limits and constants live once, in `packages/shared` (no copies).
- [ ] Docs this change makes untrue are updated (`docs/MAP.md` rows still point to real text); decisions recorded with `record-decision`.
- [ ] No open question (`docs/*/open-questions.md`) decided without the owner.
- [ ] Security, privacy and money rows in `docs/MAP.md` checked where this change touches them.
- [ ] No secrets in code or history; no new fixed monthly cost without the owner's OK.
