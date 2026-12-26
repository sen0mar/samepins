import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAYS_IMAGES_ARE_KEPT, proposeRelease } from './propose-release.mjs';
import { formatRelease } from './release-file.mjs';

const releaseOf = (letter, suffix = '') => {
  const commit = letter.repeat(40);
  const image = `${commit}${suffix}@sha256:${'1'.repeat(64)}`;

  return { commit, api: image, web: image };
};

const inputFor = (release) => ({
  release,
  builtAt: new Date('2026-12-26T15:00:00Z'),
  repository: 'owner/repo',
});

/** A repository in memory: commits are single letters, and later letters are newer. */
const fakeGithub = ({ released = null, proposed = null } = {}) => {
  const saved = [];
  const open = proposed && { number: 7, head: { ref: 'release/prod' } };
  let branch = null;

  return {
    saved,
    branch: () => branch,
    findOpenPull: () => Promise.resolve(open),
    readRelease: (name) => Promise.resolve(name === 'main' ? released : proposed),
    isOlder: (commit, than) => Promise.resolve(commit < than),
    commitRelease: (content) => Promise.resolve(content),
    moveBranch: (commit) => {
      branch = commit;

      return Promise.resolve();
    },
    savePull: (pull, text) => {
      saved.push({ number: pull?.number, ...text });

      return Promise.resolve({ html_url: 'the PR' });
    },
  };
};

describe('proposeRelease', () => {
  it('opens a PR for the first release', async () => {
    const github = fakeGithub();

    expect(await proposeRelease(inputFor(releaseOf('a')), github)).toBe('Opened the PR');

    expect(github.branch()).toBe(formatRelease(releaseOf('a')));
    expect(github.saved).toMatchObject([{ number: undefined, title: 'release: aaaaaaa' }]);
    expect(github.saved[0].body).toContain('this is the first release');
  });

  it('points the open PR to a newer build instead of opening a second one', async () => {
    const github = fakeGithub({ released: releaseOf('a'), proposed: releaseOf('b') });

    expect(await proposeRelease(inputFor(releaseOf('c')), github)).toBe('Updated the PR');

    expect(github.branch()).toBe(formatRelease(releaseOf('c')));
    expect(github.saved).toMatchObject([{ number: 7, title: 'release: ccccccc' }]);
    expect(github.saved[0].body).toContain(`compare/${'a'.repeat(40)}...${'c'.repeat(40)}`);
  });

  it('proposes the same commit again when its images were rebuilt', async () => {
    const github = fakeGithub({ proposed: releaseOf('b') });

    expect(await proposeRelease(inputFor(releaseOf('b', '-123')), github)).toBe('Updated the PR');
  });

  it.each([
    ['the open PR', { proposed: releaseOf('c') }],
    ['prod', { released: releaseOf('c') }],
  ])('never goes back to a commit older than %s', async (_, state) => {
    const github = fakeGithub(state);

    expect(await proposeRelease(inputFor(releaseOf('b')), github)).toContain('older than');
    expect(github.branch()).toBeNull();
    expect(github.saved).toEqual([]);
  });

  it('does nothing when the release is already in prod', async () => {
    const github = fakeGithub({ released: releaseOf('b') });

    expect(await proposeRelease(inputFor(releaseOf('b')), github)).toContain('already released');
    expect(github.saved).toEqual([]);
  });

  it('puts the same release on top of main again: a rollback made the PR conflict', async () => {
    const github = fakeGithub({ proposed: releaseOf('b') });

    expect(await proposeRelease(inputFor(releaseOf('b')), github)).toBe('Updated the PR');

    expect(github.branch()).toBe(formatRelease(releaseOf('b')));
    expect(github.saved).toMatchObject([{ number: 7, title: 'release: bbbbbbb' }]);
  });

  it('refuses to guess when the build started', async () => {
    const input = { ...inputFor(releaseOf('a')), builtAt: new Date('') };

    await expect(proposeRelease(input, fakeGithub())).rejects.toThrow('build date');
  });

  it('says until when the images exist, with the same number of days as ECR', async () => {
    const github = fakeGithub();
    await proposeRelease(inputFor(releaseOf('a')), github);

    const rules = readFileSync(new URL('../../infra/data/registries.tf', import.meta.url), 'utf8');

    expect(github.saved[0].body).toContain('Merge before 9 Jan 2027');
    expect(rules).toMatch(
      new RegExp(`countUnit\\s+= "days"\\s+countNumber = ${DAYS_IMAGES_ARE_KEPT}\\s`),
    );
  });
});
