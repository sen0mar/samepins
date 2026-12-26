import { describe, expect, it } from 'vitest';
import { proposeRollback } from './propose-rollback.mjs';
import { formatRelease } from './release-file.mjs';

const releaseOf = (letter) => {
  const commit = letter.repeat(40);
  const image = `${commit}@sha256:${'1'.repeat(64)}`;

  return { commit, api: image, web: image };
};

const backToA = 'revert: release bbbbbbb, back to aaaaaaa';

/** A repository in memory. `failures`: the commits, as letters, that Flux marked as failed. */
const fakeGithub = ({ proposed = null, title = backToA, failures = ['b'] } = {}) => {
  const saved = [];
  const open = proposed && {
    number: 7,
    html_url: 'the open PR',
    title,
    head: { ref: 'rollback/prod' },
  };

  return {
    saved,
    findOpenPull: () => Promise.resolve(open),
    readRelease: () => Promise.resolve(proposed),
    hasFailed: (commit) => Promise.resolve(failures.includes(commit[0])),
    commitRelease: (content) => Promise.resolve(content),
    moveBranch: (commit) => {
      saved.push({ branch: commit });

      return Promise.resolve();
    },
    savePull: (pull, text) => {
      saved.push({ number: pull?.number, ...text });

      return Promise.resolve({ html_url: 'the PR' });
    },
  };
};

const failed = 'b'.repeat(40);
const input = { failed, released: releaseOf('b'), previous: releaseOf('a') };

describe('proposeRollback', () => {
  it('opens a PR that puts the release before back', async () => {
    const github = fakeGithub();

    expect(await proposeRollback(input, github)).toBe('Opened the PR');

    expect(github.saved).toMatchObject([
      { branch: formatRelease(releaseOf('a')) },
      { number: undefined, title: backToA },
    ]);
    expect(github.saved[1].body).toContain('Only the owner merges it');
  });

  it('opens no second PR for the same failure', async () => {
    const github = fakeGithub({ proposed: releaseOf('a') });

    expect(await proposeRollback(input, github)).toContain('already in the open PR');
    expect(github.saved).toEqual([]);
  });

  it('replaces what an old open PR would put back', async () => {
    const github = fakeGithub({ proposed: releaseOf('0') });

    expect(await proposeRollback(input, github)).toBe('Updated the PR');
    expect(github.saved[1]).toMatchObject({ number: 7 });
  });

  it('moves an open PR of an earlier failure on top of main: it conflicts by now', async () => {
    const title = 'revert: release 9999999, back to aaaaaaa';
    const github = fakeGithub({ proposed: releaseOf('a'), title });

    expect(await proposeRollback(input, github)).toBe('Updated the PR');
    expect(github.saved[1]).toMatchObject({ number: 7, title: backToA });
  });

  it.each([
    ['another commit than the released one', 'c'.repeat(40)],
    ['something that is no commit', '$(touch /tmp/x)'],
    ['nothing', undefined],
  ])('does nothing when the status names %s', async (_, sha) => {
    const github = fakeGithub();

    expect(await proposeRollback({ ...input, failed: sha }, github)).toContain('Nothing to do');
    expect(github.saved).toEqual([]);
  });

  it('does nothing for the first release: there is none before it', async () => {
    const github = fakeGithub();

    expect(await proposeRollback({ ...input, previous: null }, github)).toContain('first release');
    expect(github.saved).toEqual([]);
  });

  it.each([
    ['a second failed release in a row', 'c', 'b'],
    ['a release that came back and fails too', 'a', 'b'],
  ])('never puts a failed release back, but asks for a person: %s', async (_, now, before) => {
    const github = fakeGithub({ failures: [now, before] });
    const releases = { released: releaseOf(now), previous: releaseOf(before) };

    await expect(
      proposeRollback({ failed: releases.released.commit, ...releases }, github),
    ).rejects.toThrow('a person');
    expect(github.saved).toEqual([]);
  });
});
