import { describe, expect, it } from 'vitest';
import { keepOneIssue } from './one-issue.mjs';

const bot = { login: 'github-actions[bot]' };
const ours = { number: 7, user: bot, body: 'Something is due\n<!-- some-check -->' };

const fakeApi = (issues) => {
  const sent = [];
  const record = (method) => (path, body) =>
    Promise.resolve(sent.push([method, path, body]) && { html_url: 'https://issue' });

  return { sent, get: () => Promise.resolve(issues), post: record('POST'), patch: record('PATCH') };
};

const keep = (isNeeded, issues = []) => {
  const api = fakeApi(issues);
  const issue = { name: 'some-check', title: 'Do it', body: 'WHY', done: 'Done.' };

  return keepOneIssue({ isNeeded, ...issue }, api).then(() => api.sent);
};

describe('keepOneIssue', () => {
  it('opens an issue with its label and a hidden mark', async () => {
    const [[method, path, issue], ...more] = await keep(true);

    expect([method, path, more]).toEqual(['POST', 'issues', []]);
    expect(issue).toMatchObject({ title: 'Do it', labels: ['some-check'] });
    expect(issue.body).toBe('WHY\n\n<!-- some-check -->');
  });

  it('updates the open issue instead of opening another', async () => {
    const sent = await keep(true, [ours]);

    expect(sent).toEqual([['PATCH', 'issues/7', { body: 'WHY\n\n<!-- some-check -->' }]]);
  });

  it('says why, then closes the issue once it is no longer needed', async () => {
    expect(await keep(false, [ours])).toEqual([
      ['POST', 'issues/7/comments', { body: 'Done.' }],
      ['PATCH', 'issues/7', { state: 'closed', state_reason: 'completed' }],
    ]);
  });

  it('stays quiet when there is nothing to say', async () => {
    expect(await keep(false)).toEqual([]);
  });

  it("never changes someone else's issue", async () => {
    const others = [
      { ...ours, user: { login: 'jane' } },
      { ...ours, body: 'about something else' },
      { ...ours, body: '<!-- another-check -->' },
      { ...ours, body: null },
    ];

    for (const issue of others) expect(await keep(false, [issue])).toEqual([]);
  });
});
