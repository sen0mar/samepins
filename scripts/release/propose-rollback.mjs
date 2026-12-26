#!/usr/bin/env node
// After a failed release Flux has put the previous one back in the cluster; this opens the PR that
// puts it back in git (docs/infra/ci-cd.md "Rollback"). It never merges: that is the user's.
// Run by .github/workflows/rollback.yml, with the settings read at the end; needs git's full history.
import { githubRepository } from './github.mjs';
import { formatRelease } from './release-file.mjs';
import { readReleases } from './release-history.mjs';

const ROLLBACK_BRANCH = 'rollback/prod';

function describeRollback({ released, previous }) {
  return `**The release of ${released.commit} failed, and Flux put ${previous.commit} back by itself.** This PR makes git say the same. Only the owner merges it, never an agent.

- **Merging it** deploys the previous release once more: the same images and chart as the ones that run now.
- **An open release PR** will conflict afterwards: run the \`release PR\` job of its build again. Merge that one only when it holds a fix.
- **Don't merge this** if the failed release was tried again and works now (\`deploy/flux/README.md\` "Try a failed release again"): close it.

It only changes \`deploy/releases/prod.yaml\`.`;
}

/** Why there is nothing to do, or null. `failed` comes from a commit status: only compared, never used. */
function findReasonToStop({ failed, released, previous }) {
  if (failed !== released.commit)
    return `the failed commit isn't the released one, ${released.commit}`;

  if (!previous) return 'the first release has none before it: fix it with a new one';

  return null;
}

export async function proposeRollback({ failed, released, previous }, github) {
  const reason = findReasonToStop({ failed, released, previous });
  if (reason) return `Nothing to do: ${reason}.`;

  if (await github.isOlder(released.commit, previous.commit))
    throw new Error(
      `${released.commit} was itself a rollback from ${previous.commit}, and failed too: a person must look`,
    );

  const content = formatRelease(previous);
  const open = await github.findOpenPull();
  const proposed = open && (await github.readRelease(open.head.ref));

  if (proposed && formatRelease(proposed) === content)
    return `Nothing to do: already in the open PR, ${open.html_url}.`;

  const title = `revert: release ${released.commit.slice(0, 7)}, back to ${previous.commit.slice(0, 7)}`;
  const body = describeRollback({ released, previous });

  await github.moveBranch(await github.commitRelease(content, title));
  const pull = await github.savePull(open, { title, body });

  return `${open ? 'Updated' : 'Opened'} ${pull.html_url}`;
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GH_TOKEN, FAILED_COMMIT } = process.env;

  const result = await proposeRollback(
    { failed: FAILED_COMMIT, ...readReleases() },
    githubRepository({ repository: GITHUB_REPOSITORY, token: GH_TOKEN, branch: ROLLBACK_BRANCH }),
  );

  console.info(result);
}
