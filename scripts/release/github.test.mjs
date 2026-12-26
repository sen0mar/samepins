import { describe, expect, it } from 'vitest';
import { githubRepository } from './github.mjs';
import { RELEASE_FILE, formatRelease } from './release-file.mjs';

const commit = 'a'.repeat(40);
const image = `${commit}@sha256:${'1'.repeat(64)}`;
const release = { commit, api: image, web: image };

/** Answers each `METHOD path` from a table (404 when it isn't there) and records what was sent. */
const connect = (answers, options = {}) => {
  const sent = [];

  const fetch = (url, { method, body }) => {
    const path = url.replace('https://api.github.com/repos/owner/repo/', '');
    const answer = answers[`${method} ${path}`];
    if (body) sent.push([`${method} ${path}`, JSON.parse(body)]);

    return Promise.resolve(Response.json(answer ?? {}, { status: answer ? 200 : 404 }));
  };

  return {
    sent,
    github: githubRepository({ repository: 'owner/repo', token: 'token', fetch, ...options }),
  };
};

describe('githubRepository', () => {
  it('reads the release of a branch, or null before the first one', async () => {
    const content = Buffer.from(formatRelease(release)).toString('base64');
    const { github } = connect({ [`GET contents/${RELEASE_FILE}?ref=main`]: { content } });

    expect(await github.readRelease('main')).toEqual(release);
    expect(await github.readRelease('release/prod')).toBeNull();
  });

  it('commits only the release file, on top of main', async () => {
    const { github, sent } = connect({
      'GET git/ref/heads/main': { object: { sha: 'main-commit' } },
      'GET git/commits/main-commit': { tree: { sha: 'main-tree' } },
      'POST git/trees': { sha: 'new-tree' },
      'POST git/commits': { sha: 'new-commit' },
    });

    expect(await github.commitRelease('content', 'release: aaaaaaa')).toBe('new-commit');

    expect(sent).toEqual([
      [
        'POST git/trees',
        {
          base_tree: 'main-tree',
          tree: [{ path: RELEASE_FILE, mode: '100644', type: 'blob', content: 'content' }],
        },
      ],
      [
        'POST git/commits',
        { message: 'release: aaaaaaa', tree: 'new-tree', parents: ['main-commit'] },
      ],
    ]);
  });

  it('moves its branch in one step, or creates it', async () => {
    const existing = connect({
      'GET git/ref/heads/release/prod': { object: { sha: 'old' } },
      'PATCH git/refs/heads/release/prod': { ok: true },
    });
    const missing = connect({ 'POST git/refs': { ok: true } });

    await existing.github.moveBranch('new');
    await missing.github.moveBranch('new');

    expect(existing.sent).toEqual([
      ['PATCH git/refs/heads/release/prod', { sha: 'new', force: true }],
    ]);
    expect(missing.sent).toEqual([
      ['POST git/refs', { ref: 'refs/heads/release/prod', sha: 'new' }],
    ]);
  });

  it('updates the open PR, or opens one against main', async () => {
    const { github, sent } = connect({ 'PATCH pulls/7': { ok: true }, 'POST pulls': { ok: true } });
    const text = { title: 'title', body: 'body' };

    await github.savePull({ number: 7 }, text);
    await github.savePull(null, text);

    expect(sent).toEqual([
      ['PATCH pulls/7', text],
      ['POST pulls', { ...text, head: 'release/prod', base: 'main' }],
    ]);
  });

  it('knows an older commit, and finds the open PR', async () => {
    const { github } = connect({
      'GET compare/new...old': { status: 'behind' },
      'GET compare/old...new': { status: 'ahead' },
      'GET pulls?state=open&base=main&head=owner%3Arelease%2Fprod': [{ number: 7 }],
    });

    expect(await github.isOlder('old', 'new')).toBe(true);
    expect(await github.isOlder('new', 'old')).toBe(false);
    expect(await github.findOpenPull()).toEqual({ number: 7 });
  });

  it('keeps a rollback on its own branch, next to an open release PR', async () => {
    const { github, sent } = connect(
      { 'POST git/refs': { ok: true }, 'POST pulls': { ok: true } },
      { branch: 'rollback/prod' },
    );

    await github.moveBranch('new');
    await github.savePull(null, {});

    expect(sent).toEqual([
      ['POST git/refs', { ref: 'refs/heads/rollback/prod', sha: 'new' }],
      ['POST pulls', { head: 'rollback/prod', base: 'main' }],
    ]);
  });

  it('knows which release Flux marked as failed, also after a later mark', async () => {
    const { github } = connect({
      'GET commits/bad/statuses?per_page=100': [
        { context: 'flux/release', state: 'success' },
        { context: 'flux/release', state: 'failure' },
      ],
      'GET commits/good/statuses?per_page=100': [{ context: 'other', state: 'failure' }],
    });

    expect(await github.hasFailed('bad')).toBe(true);
    expect(await github.hasFailed('good')).toBe(false);
  });

  it('stops on a refusal instead of guessing', async () => {
    const { github } = connect({});

    await expect(github.savePull(null, {})).rejects.toThrow('POST pulls: 404');
  });
});
