#!/usr/bin/env node
// Puts the plan on the PR: one comment, replaced at each push.
// Run: node scripts/terraform/comment-plan.mjs <file>   (CI: .github/workflows/terraform.yml)
import { readFileSync } from 'node:fs';
import { githubApi } from '../shared/github-api.mjs';

const MARK = '<!-- terraform-plan -->';
const AUTHOR = 'github-actions[bot]';

async function findOwnComment(pull, api) {
  for (let page = 1; ; page += 1) {
    const comments = await api.get(`issues/${pull}/comments?per_page=100&page=${page}`);
    const own = comments.find(({ user, body }) => user.login === AUTHOR && body.startsWith(MARK));

    if (own || comments.length === 0) return own ?? null;
  }
}

export async function commentPlan({ pull, body }, api) {
  const own = await findOwnComment(pull, api);
  const comment = { body: `${MARK}\n${body}` };

  if (own) await api.patch(`issues/comments/${own.id}`, comment);
  else await api.post(`issues/${pull}/comments`, comment);
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GH_TOKEN, PULL_REQUEST } = process.env;

  await commentPlan(
    { pull: PULL_REQUEST, body: readFileSync(process.argv[2], 'utf8') },
    githubApi({ repository: GITHUB_REPOSITORY, token: GH_TOKEN }),
  );
}
