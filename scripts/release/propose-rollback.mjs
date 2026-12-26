#!/usr/bin/env node
// After a failed release, opens the PR that puts the previous one back in git: Flux has already done
// so in the cluster (docs/infra/ci-cd.md "Rollback"). It never merges: that is the user's.
// Run by .github/workflows/rollback.yml, with the settings read at the end; needs git's full history.
import { githubRepository } from './github.mjs';
import { formatRelease } from './release-file.mjs';
import { readReleases } from './release-history.mjs';

const ROLLBACK_BRANCH = 'rollback/prod';

function describeRollback({ released, previous }) {
  return `**The release of ${released.commit} failed.** Flux normally puts ${previous.commit} back by itself, and this PR makes git say the same. Only the owner merges it, never an agent.

- **Merging it** deploys ${previous.commit} once more: normally the same images and chart as the ones that run now.
- **Look first** if the server is new: there was nothing to go back to, so the failed release is still there, and merging this deploys the older one.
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

  // Two failures in a row: what runs now is an older release, and git's history can't say which.
  if (await github.hasFailed(previous.commit))
    throw new Error(
      `${released.commit} failed, and ${previous.commit} before it failed once too: a person must choose what to put back`,
    );

  const content = formatRelease(previous);
  const title = `revert: release ${released.commit.slice(0, 7)}, back to ${previous.commit.slice(0, 7)}`;
  const open = await github.findOpenPull();
  const proposed = open && (await github.readRelease(open.head.ref));

  // Another title is an earlier failure: that PR conflicts by now, so it moves on top of main.
  if (proposed && open.title === title && formatRelease(proposed) === content)
    return `Nothing to do: already in the open PR, ${open.html_url}.`;

  const body = describeRollback({ released, previous });

  await github.moveBranch(await github.commitRelease(content, title));
  const pull = await github.savePull(open, { title, body });

  return `${open ? 'Updated' : 'Opened'} ${pull.html_url}`;
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GITHUB_EVENT_NAME, GH_TOKEN, STATUS_TOKEN, FAILED_COMMIT } =
    process.env;
  const releases = readReleases();

  // Started by hand: the person says that the release on main failed.
  const byHand = GITHUB_EVENT_NAME === 'workflow_dispatch';
  const failed = byHand ? releases.released.commit : FAILED_COMMIT;

  const connect = (token) =>
    githubRepository({ repository: GITHUB_REPOSITORY, token, branch: ROLLBACK_BRANCH });

  // The bot may not read statuses; the workflow's own token may.
  const { hasFailed } = connect(STATUS_TOKEN);
  const result = await proposeRollback(
    { failed, ...releases },
    { ...connect(GH_TOKEN), hasFailed },
  );

  console.info(result);
}
