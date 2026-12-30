import { describe, expect, it } from 'vitest';
import { whatToCheck } from './what-to-check.mjs';
import { fakeShell } from '../shared/fake-shell.mjs';

const RELEASE = 'deploy/releases/prod.yaml';
const EVERYTHING = { releaseOnly: false, images: true, k3dParts: ['app', 'platform', 'releases'] };

const onPullRequest = (files, base = 'main') =>
  whatToCheck({ base }, fakeShell({ 'git diff': files.join('\n') }).run);

const onMain = (files) =>
  whatToCheck({ before: 'abc' }, fakeShell({ 'git diff': files.join('\n') }).run);

describe('what a PR must check', () => {
  it('starts the app in the cluster when only app code changes, without the other cluster checks', () => {
    for (const file of ['apps/web/app/root.tsx', 'packages/shared/src/index.ts', 'pnpm-lock.yaml'])
      expect(onPullRequest([file])).toEqual({
        releaseOnly: false,
        images: true,
        k3dParts: ['app'],
      });
  });

  it.each([
    'deploy/charts/samepins/values.yaml',
    '.github/workflows/ci.yml',
    'apps/api/Dockerfile',
    'apps/api/src/smoke-test.ts',
    'apps/api/src/clear-pages-job.ts',
    'packages/db/src/backup/upload.ts',
    'scripts/release/release-file.mjs',
  ])('runs every cluster check for %s, which they test', (file) => {
    expect(onPullRequest(['apps/web/app/root.tsx', file])).toEqual(EVERYTHING);
  });

  it('starts no cluster for docs and scripts', () => {
    expect(onPullRequest(['docs/MAP.md', 'scripts/related-tests.mjs'])).toMatchObject({
      releaseOnly: false,
      images: false,
    });
  });

  it('knows a release PR, which changes one file', () => {
    expect(onPullRequest([RELEASE])).toMatchObject({ releaseOnly: true, images: false });
    expect(onPullRequest([RELEASE, 'docs/MAP.md'])).toMatchObject({ releaseOnly: false });
  });

  it('checks everything on a PR to another branch: its base can become main without a new run', () => {
    for (const file of [RELEASE, 'docs/MAP.md'])
      expect(onPullRequest([file], 'feat/other')).toEqual(EVERYTHING);
  });

  it('compares with where the branch started, and sees a file that moved away', () => {
    const { commands, run } = fakeShell();
    whatToCheck({ base: 'main' }, run);

    expect(commands).toEqual(['git diff --name-only --no-renames origin/main...HEAD']);
  });
});

describe('what a commit on main must check', () => {
  it('checks everything, whatever changed', () => {
    expect(onMain(['docs/MAP.md'])).toEqual(EVERYTHING);
    expect(onMain([RELEASE, 'docs/MAP.md'])).toEqual(EVERYTHING);
  });

  it('checks nothing again after a release: the code is the same', () => {
    expect(onMain([RELEASE])).toMatchObject({ releaseOnly: true, images: false });
  });

  it('checks everything when it cannot tell what changed', () => {
    const { run } = fakeShell({ 'git diff': new Error('bad object') });

    expect(whatToCheck({ before: '0'.repeat(40) }, run)).toEqual(EVERYTHING);
    expect(onMain([])).toEqual(EVERYTHING);
  });
});
