#!/usr/bin/env node
// Keeps one issue about drift: AWS differs from the code, because someone changed it by hand or a
// merged change was never applied. Opens it, updates it, and closes it when both match again.
// Run: node scripts/terraform/report-drift.mjs <file>   (CI: .github/workflows/nightly.yml)
import { readFileSync } from 'node:fs';
import { githubApi } from '../shared/github-api.mjs';
import { keepOneIssue } from '../shared/one-issue.mjs';

const describe = ({ body, runUrl }) => `AWS differs from the code on \`main\` ([run](${runUrl})).

- **Changed by hand, and it should stay?** Put it in the code with a PR.
- **Changed by hand by mistake?** Actions → "Terraform apply" → "Run workflow" puts the code's version back, after the approval.
- **Merged but never applied?** The same. What is marked 💻 is applied from the laptop.
- **Was an apply running at that moment?** Then this may be only that: the next check tells.

This issue closes by itself when both match again.

${body}`;

export function reportDrift({ drift, body, runUrl }, api) {
  return keepOneIssue(
    {
      isNeeded: drift,
      name: 'terraform-drift',
      title: 'AWS differs from the code',
      body: describe({ body, runUrl }),
      done: `AWS matches the code again ([run](${runUrl})).`,
    },
    api,
  );
}

if (import.meta.main) {
  const { DRIFT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GH_TOKEN } = process.env;

  const issue = await reportDrift(
    {
      drift: DRIFT === 'true',
      body: readFileSync(process.argv[2], 'utf8'),
      runUrl: `https://github.com/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`,
    },
    githubApi({ repository: GITHUB_REPOSITORY, token: GH_TOKEN }),
  );

  console.info(issue ? issue.html_url : 'No drift, and no open issue about it.');
}
