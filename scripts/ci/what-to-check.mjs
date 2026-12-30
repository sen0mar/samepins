#!/usr/bin/env node
// Says what a CI run must check (docs/infra/ci-cd.md "Speed and cost"), from the files that changed.
// Run: node scripts/ci/what-to-check.mjs   (in .github/actions/what-to-check, with git's full history)
import { appendFileSync } from 'node:fs';
import { RELEASE_FILE } from '../release/release-file.mjs';
import { runCommand } from '../shared/run-command.mjs';

/** What the images and the charts are built from, and the form of the release that Flux reads. */
const IMAGE_FILES =
  /^((apps|packages|lambdas|deploy|design|\.github)\/|(package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.dockerignore|scripts\/check-image\.mjs|scripts\/release\/release-file\.mjs)$)/;

/** What only the longer checks in the cluster test: the platform, the backup and the jobs of a release. */
const CLUSTER_FILES =
  /^((deploy|\.github|packages\/db\/src\/backup)\/|apps\/[^/]+\/Dockerfile$|apps\/api\/src\/(smoke-test|clear-pages)|scripts\/release\/release-file\.mjs$)/;

const ALL_PARTS = ['app', 'platform', 'releases'];

/** The changed files, or none when git can't tell (the commit before is unknown). */
function changedFiles(range, run) {
  try {
    // --no-renames: a file that moves out of a folder changes that folder too.
    return run('git', ['diff', '--name-only', '--no-renames', range]).split('\n').filter(Boolean);
  } catch {
    return [];
  }
}

/** `base`: the branch a PR goes to. Without it, a push to main, and `before` is the commit before it. */
export function whatToCheck({ base, before }, run = runCommand) {
  const files = changedFiles(base ? `origin/${base}...HEAD` : `${before}..HEAD`, run);
  const others = files.filter((file) => file !== RELEASE_FILE);

  // Green checks stay green when a PR's base changes later, so one to another branch skips nothing.
  const toOtherBranch = Boolean(base) && base !== 'main';
  const releaseOnly = files.length > 0 && others.length === 0 && !toOtherBranch;
  const everything = files.length === 0 || toOtherBranch || (!base && !releaseOnly);

  return {
    releaseOnly,
    images: everything || others.some((file) => IMAGE_FILES.test(file)),
    k3dParts: everything || others.some((file) => CLUSTER_FILES.test(file)) ? ALL_PARTS : ['app'],
  };
}

if (import.meta.main) {
  const { GITHUB_BASE_REF, BEFORE, GITHUB_OUTPUT } = process.env;
  const { releaseOnly, images, k3dParts } = whatToCheck({ base: GITHUB_BASE_REF, before: BEFORE });

  const answer = `release_only=${releaseOnly}\nimages=${images}\nk3d_parts=${JSON.stringify(k3dParts)}\n`;
  console.log(answer);
  appendFileSync(GITHUB_OUTPUT, answer);
}
