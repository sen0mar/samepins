import { describe, expect, it } from 'vitest';
import { reportDrift } from './report-drift.mjs';

const bot = { login: 'github-actions[bot]' };
const ours = { number: 7, user: bot, body: 'AWS differs\n<!-- terraform-drift -->' };

const fakeApi = (issues) => {
  const sent = [];
  const record = (method) => (path, body) =>
    Promise.resolve(sent.push([method, path, body]) && { html_url: 'https://issue' });

  return { sent, get: () => Promise.resolve(issues), post: record('POST'), patch: record('PATCH') };
};

const report = (input, issues = []) => {
  const api = fakeApi(issues);

  return reportDrift({ runUrl: 'https://run', body: 'PLAN', ...input }, api).then(() => api.sent);
};

describe('reportDrift', () => {
  it('opens an issue when AWS differs from the code', async () => {
    const [[method, path, issue], ...more] = await report({ drift: true });

    expect([method, path, more]).toEqual(['POST', 'issues', []]);
    expect(issue.labels).toEqual(['terraform-drift']);
    expect(issue.body).toContain('PLAN');
    expect(issue.body).toContain('https://run');
    expect(issue.body).toContain('<!-- terraform-drift -->');
  });

  it('updates the open issue instead of opening another', async () => {
    const sent = await report({ drift: true }, [ours]);

    expect(sent).toEqual([['PATCH', 'issues/7', { body: expect.stringContaining('PLAN') }]]);
  });

  it('closes the issue once AWS matches the code again', async () => {
    const sent = await report({ drift: false }, [ours]);

    expect(sent).toEqual([
      ['POST', 'issues/7/comments', { body: expect.stringContaining('https://run') }],
      ['PATCH', 'issues/7', { state: 'closed', state_reason: 'completed' }],
    ]);
  });

  it('stays quiet when there is nothing to say', async () => {
    expect(await report({ drift: false })).toEqual([]);
  });

  it("never changes someone else's issue", async () => {
    const others = [
      { ...ours, user: { login: 'jane' } },
      { ...ours, body: 'about something else' },
      { ...ours, body: null },
    ];

    for (const issue of others) expect(await report({ drift: false }, [issue])).toEqual([]);
  });
});
