import { describe, expect, it } from 'vitest';
import { proposeRollback } from './propose-rollback.mjs';
import { formatRelease } from './release-file.mjs';

const releaseOf = (letter) => {
  const commit = letter.repeat(40);
  const image = `${commit}@sha256:${'1'.repeat(64)}`;

  return { commit, api: image, web: image };
};

/** A repository in memory: commits are single letters, and later letters are newer. */
const fakeGithub = ({ proposed = null } = {}) => {
  const saved = [];
  const open = proposed && { number: 7, html_url: 'the open PR', head: { ref: 'rollback/prod' } };

  return {
    saved,
    findOpenPull: () => Promise.resolve(open),
    readRelease: () => Promise.resolve(proposed),
    isOlder: (commit, than) => Promise.resolve(commit < than),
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
      { number: undefined, title: 'revert: release bbbbbbb, back to aaaaaaa' },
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

  it('asks for a person when the release that came back fails too, instead of going forward', async () => {
    const github = fakeGithub();
    const backAgain = {
      failed: 'a'.repeat(40),
      released: releaseOf('a'),
      previous: releaseOf('b'),
    };

    await expect(proposeRollback(backAgain, github)).rejects.toThrow('a person');
    expect(github.saved).toEqual([]);
  });
});
