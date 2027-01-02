#!/usr/bin/env node
// Opens the release PR, or points the open one to a newer build (docs/infra/ci-cd.md "Release PR").
// It never merges: that is the user's approval of a deploy.
// Run by the `release-pr` job of .github/workflows/build.yml, with the settings read at the end.
import { githubRepository } from './github.mjs';
import { formatRelease } from './release-file.mjs';

/** ECR deletes images that were never released (rule 2 in infra/data/registries.tf). */
export const DAYS_IMAGES_ARE_KEPT = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

function formatDay(date) {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function describeRelease({ release, released, builtAt, repository }) {
  const url = `https://github.com/${repository}`;
  const mergeBefore = new Date(builtAt.getTime() + DAYS_IMAGES_ARE_KEPT * DAY_MS);

  const changes = released
    ? `[what changed since the last release](${url}/compare/${released.commit}...${release.commit})`
    : `[everything up to this commit](${url}/commits/${release.commit}): this is the first release`;

  return `**Merging this PR deploys the app to prod.** Only the owner merges it, never an agent.

- **Code:** ${changes}. Its checks on \`main\` are green.
- **Merge before ${formatDay(mergeBefore)}.** After that, ECR has deleted these images. To build them again, run the [Build workflow](${url}/actions/workflows/build.yml) by hand ("Run workflow"): it updates this PR.

A newer build on \`main\` updates this PR by itself. It only changes \`deploy/releases/prod.yaml\`.`;
}

/** Why there is nothing to propose, or null. The bot never goes back to an older commit. */
async function findReasonToStop(release, { released, proposed }, github) {
  if (released && formatRelease(released) === formatRelease(release)) return 'already released';

  for (const earlier of [released, proposed]) {
    if (earlier && (await github.isOlder(release.commit, earlier.commit)))
      return `older than ${earlier.commit}, which is already proposed or released`;
  }

  return null;
}

export async function proposeRelease({ release, builtAt, repository }, github) {
  if (Number.isNaN(builtAt.getTime())) throw new Error('the build date is missing');

  const open = await github.findOpenPull();
  const released = await github.readRelease('main');
  const proposed = open && (await github.readRelease(open.head.ref));

  const reason = await findReasonToStop(release, { released, proposed }, github);
  if (reason) return `Nothing to do: ${release.commit} is ${reason}.`;

  const title = `release: ${release.commit.slice(0, 7)}`;
  const body = describeRelease({ release, released, builtAt, repository });

  // Also when the PR already holds this release: a new commit on today's `main` ends a conflict.
  await github.moveBranch(await github.commitRelease(formatRelease(release), title));
  const pull = await github.savePull(open, { title, body });

  return `${open ? 'Updated' : 'Opened'} ${pull.html_url}`;
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GH_TOKEN, RELEASE_COMMIT, BUILT_AT, API_TAG, WEB_TAG } = process.env;
  const { TILES_VERSION: tiles, PHOTO_VERSION: photo } = process.env;

  if (!tiles || !photo) throw new Error('TILES_VERSION or PHOTO_VERSION is missing');

  const result = await proposeRelease(
    {
      release: { commit: RELEASE_COMMIT, api: API_TAG, web: WEB_TAG, tiles, photo },
      builtAt: new Date(BUILT_AT),
      repository: GITHUB_REPOSITORY,
    },
    githubRepository({ repository: GITHUB_REPOSITORY, token: GH_TOKEN }),
  );

  console.info(result);
}
