#!/usr/bin/env node
// Keeps one issue about drift: AWS differs from the code, because someone changed it by hand or a
// merged change was never applied. Opens it, updates it, and closes it when both match again.
// Run: node scripts/terraform/report-drift.mjs <file>   (CI: .github/workflows/nightly.yml)
import { readFileSync } from 'node:fs';
import { githubApi } from '../shared/github-api.mjs';

const LABEL = 'terraform-drift';
const AUTHOR = 'github-actions[bot]';

const describe = ({ body, runUrl }) => `AWS differs from the code on \`main\` ([run](${runUrl})).

- **Changed by hand, and it should stay?** Put it in the code with a PR.
- **Changed by hand by mistake?** Actions → "Terraform apply" → "Run workflow" puts the code's version back, after the approval.
- **Merged but never applied?** The same. What is marked 💻 is applied from the laptop.

This issue closes by itself when both match again.

${body}`;

export async function reportDrift({ drift, body, runUrl }, api) {
  const issues = await api.get(`issues?state=open&labels=${LABEL}&per_page=100`);
  const open = issues.find(({ user }) => user.login === AUTHOR);
  const text = describe({ body, runUrl });

  if (drift && open) return api.patch(`issues/${open.number}`, { body: text });
  if (drift)
    return api.post('issues', { title: 'AWS differs from the code', body: text, labels: [LABEL] });
  if (!open) return null;

  await api.post(`issues/${open.number}/comments`, {
    body: `AWS matches the code again ([run](${runUrl})).`,
  });

  return api.patch(`issues/${open.number}`, { state: 'closed', state_reason: 'completed' });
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
