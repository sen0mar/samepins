import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { checkAnswer, createApiClient } from '~/lib/api';
import { server } from '~/test/msw';
import { loadApiStatus } from './load-api-status';

const api = createApiClient({ baseUrl: 'http://api.test', checkAnswer });
const health = 'http://api.test/api/health';

describe('loadApiStatus', () => {
  it('is up when the API answers ok', async () => {
    server.use(http.get(health, () => HttpResponse.json({ status: 'ok' })));

    await expect(loadApiStatus(api)).resolves.toEqual({ status: 'up' });
  });

  it('is down with the reason when the API reports a problem', async () => {
    server.use(
      http.get(health, () =>
        HttpResponse.json(
          {
            type: 'about:blank',
            title: 'Service unavailable',
            status: 503,
            code: 'SERVICE_UNAVAILABLE',
            requestId: 'req-9',
          },
          { status: 503 },
        ),
      ),
    );

    await expect(loadApiStatus(api)).resolves.toEqual({
      status: 'down',
      error: { messageKey: 'codes.SERVICE_UNAVAILABLE', action: 'retry', requestId: 'req-9' },
    });
  });

  it('is down with the network reason when the API cannot be reached', async () => {
    server.use(http.get(health, () => HttpResponse.error()));

    await expect(loadApiStatus(api)).resolves.toMatchObject({
      status: 'down',
      error: { messageKey: 'fallback.network' },
    });
  });

  it('is down when the answer breaks the contract', async () => {
    server.use(http.get(health, () => HttpResponse.json({ status: 'maybe' })));

    await expect(loadApiStatus(api)).resolves.toMatchObject({
      status: 'down',
      error: { messageKey: 'fallback.server' },
    });
  });
});
