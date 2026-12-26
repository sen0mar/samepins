import { describe, expect, it } from 'vitest';
import { commentPlan } from './comment-plan.mjs';

const bot = { login: 'github-actions[bot]' };

const fakeApi = (comments) => {
  const sent = [];

  return {
    sent,
    get: (path) => Promise.resolve(path.endsWith('page=1') ? comments : []),
    post: (path, body) => Promise.resolve(sent.push(['POST', path, body.body])),
    patch: (path, body) => Promise.resolve(sent.push(['PATCH', path, body.body])),
  };
};

describe('commentPlan', () => {
  it('writes one comment', async () => {
    const api = fakeApi([{ id: 1, user: { login: 'jane' }, body: 'hello' }]);

    await commentPlan({ pull: 7, body: 'PLAN' }, api);

    expect(api.sent).toEqual([['POST', 'issues/7/comments', expect.stringContaining('PLAN')]]);
  });

  it('replaces its own comment on the next push', async () => {
    const first = fakeApi([]);
    await commentPlan({ pull: 7, body: 'OLD' }, first);
    const api = fakeApi([{ id: 5, user: bot, body: first.sent[0][2] }]);

    await commentPlan({ pull: 7, body: 'NEW' }, api);

    expect(api.sent).toEqual([['PATCH', 'issues/comments/5', expect.stringContaining('NEW')]]);
  });

  it("never touches someone else's comment, even with the same mark", async () => {
    const first = fakeApi([]);
    await commentPlan({ pull: 7, body: 'OLD' }, first);
    const api = fakeApi([{ id: 5, user: { login: 'jane' }, body: first.sent[0][2] }]);

    await commentPlan({ pull: 7, body: 'NEW' }, api);

    expect(api.sent[0][0]).toBe('POST');
  });
});
