---
name: record-decision
description: Record a design decision the user has agreed to, updating the one doc that owns it, an ADR and open questions, without losing any text. Use when a decision is made or a design doc must change.
argument-hint: "[decision in a few words]"
---
# Record decision: $ARGUMENTS

Only for decisions the user has agreed to. If it isn't agreed yet, ask first.

1. **Find the owner.** Use `docs/MAP.md` to find the one file that owns this fact. Search `docs/` for every other place that mentions it.
2. **Edit, never delete:**
   - a changed decision: `~~old~~ → new (decided <date>)`
   - an answered open question: `~~question~~ → answer`
   - other mentions: point to the owner file instead of restating the fact
3. **ADR** (only for big architecture or tech-stack choices): add `docs/adr/NNNN-short-title.md` (next number) with Date, Context (problem, constraints), Decision, Alternatives (rejected, and why), Consequences. Never edit an existing ADR: a changed decision gets a new ADR that says which one it replaces, and the old one gets a "Replaced by NNNN" line.
4. **Map:** if text moved or a new file was added, update the `docs/MAP.md` rows that need it.
5. **Report** a short summary the user can take to the hub thread: the decision, the files changed, and any other doc or thread affected.
