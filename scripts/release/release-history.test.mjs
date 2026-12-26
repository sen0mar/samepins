import { describe, expect, it } from 'vitest';
import { fakeShell } from '../shared/fake-shell.mjs';
import { RELEASE_FILE, formatRelease } from './release-file.mjs';
import { readReleaseAt, readReleases } from './release-history.mjs';

const releaseOf = (letter) => {
  const commit = letter.repeat(40);
  const image = `${commit}@sha256:${'1'.repeat(64)}`;

  return { commit, api: image, web: image };
};

const merge = 'd'.repeat(40);

describe('readReleaseAt', () => {
  it('reads what was released at a commit of main', () => {
    const { commands, run } = fakeShell({
      'git ls-tree': `${RELEASE_FILE}\n`,
      'git show': formatRelease(releaseOf('a')),
    });

    expect(readReleaseAt(merge, run)).toEqual(releaseOf('a'));
    expect(commands.at(-1)).toBe(`git show ${merge}:${RELEASE_FILE}`);
  });

  it('finds none before the first release', () => {
    const { run } = fakeShell();

    expect(readReleaseAt(merge, run)).toBeNull();
  });
});

describe('readReleases', () => {
  it('reads the release that is on main now, and the one before it', () => {
    const { commands, run } = fakeShell({
      'git log': `${merge}\n`,
      'git ls-tree': `${RELEASE_FILE}\n`,
      [`git show ${merge}^:`]: formatRelease(releaseOf('a')),
      [`git show ${merge}:`]: formatRelease(releaseOf('b')),
    });

    expect(readReleases(run)).toEqual({ released: releaseOf('b'), previous: releaseOf('a') });
    // Only main's own steps: the bot's commit on its branch isn't one.
    expect(commands[0]).toBe(`git log -1 --first-parent --format=%H -- ${RELEASE_FILE}`);
  });
});
