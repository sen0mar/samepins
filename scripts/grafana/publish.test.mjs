import { describe, expect, it, vi } from 'vitest';
import { publish } from './publish.mjs';

const answer = (status, body = {}) => new Response(JSON.stringify(body), { status });

function run(fetch, overrides = {}) {
  return publish({
    url: 'https://example.grafana.net',
    token: 'secret-token',
    alerts: [],
    dashboard: { uid: 'overview', title: 'Overview' },
    fetch,
    ...overrides,
  });
}

const calls = (fetch) => fetch.mock.calls.map(([url, { method }]) => `${method} ${url}`);

describe('publish', () => {
  it('makes the folder, then replaces the dashboard and all alerts', async () => {
    const fetch = vi.fn(() => Promise.resolve(answer(200)));
    await run(fetch);

    expect(calls(fetch)).toEqual([
      'POST https://example.grafana.net/api/folders',
      'POST https://example.grafana.net/api/dashboards/db',
      'PUT https://example.grafana.net/api/v1/provisioning/folder/samepins/rule-groups/samepins',
    ]);
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
      dashboard: { uid: 'overview', title: 'Overview', id: null },
      folderUid: 'samepins',
      overwrite: true,
    });
  });

  it.each([409, 412])('goes on when the folder is already there (%i)', async (status) => {
    const fetch = vi.fn((url) =>
      Promise.resolve(url.endsWith('/api/folders') ? answer(status) : answer(200)),
    );
    await run(fetch);

    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('fails when Grafana says that something else is in the way', async () => {
    const fetch = vi.fn((url) =>
      Promise.resolve(url.endsWith('/api/dashboards/db') ? answer(412) : answer(200)),
    );

    await expect(run(fetch)).rejects.toThrow(/412/);
  });

  it('fails when Grafana refuses, without showing the token', async () => {
    const fetch = vi.fn(() => Promise.resolve(answer(403, { message: 'no' })));

    await expect(run(fetch)).rejects.toThrow(/403/);
    await expect(run(fetch)).rejects.not.toThrow(/secret-token/);
  });

  it('refuses an address that is not https', async () => {
    const fetch = vi.fn();

    await expect(run(fetch, { url: 'http://example.grafana.net' })).rejects.toThrow(/https/);
    expect(fetch).not.toHaveBeenCalled();
  });
});
