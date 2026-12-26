# 0004: GitHub applies Terraform after an approval, except what guards GitHub itself

- **Date:** 26 Dec 2026
- **Status:** accepted

## Context
Until now every change to AWS was applied from the owner's laptop, with `AdminRole`. A team can't work like that: nobody else sees the plan, and changes made by hand go unnoticed. But the role that applies Terraform is the strongest one a CI system can hold. Whoever may change IAM roles can give themselves everything, and the `bootstrap` stack holds that very role. The repo is public, and coding agents share the owner's laptop and GitHub sign-in.

## Decision
- A PR shows its plan as a comment. After the merge, GitHub applies `data`, then `platform`, each only after the owner's approval, and only if the plan is still the one approved.
- `bootstrap`, the backups bucket and the audit log are applied from the laptop, and planned by CI like the rest.
- The apply role can't change its own rights, and every role it makes or changes must carry a permissions boundary (a limit it can't remove).
- Agents on the laptop use a GitHub token that can't approve or change the repo's settings.

## Alternatives
- **Everything through CI, `bootstrap` too:** a hijacked job could remove its own limits, then read or delete the backups.
- **Everything from the laptop:** the plan stays private to one person, and `AdminRole` is open for every small change.
- **A second GitHub account for agents:** as strong as the weaker token, but one more account to look after.
- **HCP Terraform or Atlantis:** one more service that holds the same rights. Worth another look with a team.

## Consequences
- Changes to GitHub's own rights stay a step by hand: a laptop apply, after the merge. The nightly plan reports a forgotten one.
- The approval is the only guard on the server: who can replace it can reach the live database.
- One GitHub token must be renewed when it expires.
