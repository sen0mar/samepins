---
paths:
  - "docs/**"
---
# Docs rules

- Each fact lives in one file. Link to it instead of copying it.
- Once code exists, the code is the source of truth for exact shapes and values: API contracts (`packages/shared`), DB schema (`packages/db`), Terraform/Helm (`infra/`, `deploy/`). When you build a part, replace its endpoint rows, column lists or config values in the docs with a pointer to the code. Keep in the docs what code can't show: the why, rejected options, flows, who enforces what, security reasoning, costs, runbooks.
- Keep files under ~200 lines. Split by topic when they grow, and update every `docs/MAP.md` row that points to the moved text.
- Never delete a decision. Mark a resolved question `~~question~~ → answer` and a replaced decision `~~old~~ → new (date)`.
- Only change a design decision after the user agrees. Use the `record-decision` skill.
- `handovers.md` files are history: don't edit them.
- After editing docs, run `node scripts/check-docs-map.mjs`: every map reference must exist and every doc must be reachable.
