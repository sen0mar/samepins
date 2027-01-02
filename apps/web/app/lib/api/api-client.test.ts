import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '~/test/msw';
import { createApiClient } from './api-client';
import { ApiProblem } from './api-problem';
import { checkAnswer } from './check-answer';

const BASE = 'http://api.test';

const api = createApiClient({ baseUrl: BASE, checkAnswer });

const trusting = createApiClient({ baseUrl: BASE });

const problem = (status: number, body: object) =>
  HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } });

describe('createApiClient', () => {
  it('calls the path of a contract and returns the parsed body', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'ok' })));

    await expect(api('get', '/api/health')).resolves.toEqual({ status: 'ok' });
  });

  it('fills path params and the query string', async () => {
    server.use(
      http.get(`${BASE}/api/v1/guides/:code/viewer`, ({ params, request }) =>
        HttpResponse.json({ code: params['code'], search: new URL(request.url).search }),
      ),
    );

    const result = await trusting('get', '/api/v1/guides/:code/viewer', {
      params: { code: 'a b' },
      query: { locale: 'es' },
    });

    expect(result).toEqual({ code: 'a b', search: '?locale=es' });
  });

  it('sends a JSON body', async () => {
    server.use(
      http.put(`${BASE}/api/v1/me/birth-date`, async ({ request }) =>
        HttpResponse.json({
          type: request.headers.get('Content-Type'),
          sent: await request.json(),
        }),
      ),
    );

    const body = { birthDate: '1990-01-31' };

    await expect(trusting('put', '/api/v1/me/birth-date', { body })).resolves.toEqual({
      type: 'application/json',
      sent: body,
    });
  });

  it('only knows the addresses and the input of the contracts', () => {
    const mistakes = () => [
      // @ts-expect-error -- no contract has this address
      api('get', '/api/v1/nowhere'),
      // @ts-expect-error -- the contract of this address has another method
      api('post', '/api/health'),
      // @ts-expect-error -- its contract asks for a body
      api('put', '/api/v1/me/birth-date'),
    ];

    expect(mistakes).toBeTypeOf('function');
  });

  it('turns a problem response into an ApiProblem', async () => {
    server.use(
      http.get(`${BASE}/api/health`, () =>
        problem(503, {
          type: 'about:blank',
          title: 'Service unavailable',
          status: 503,
          code: 'SERVICE_UNAVAILABLE',
          requestId: 'req-1',
        }),
      ),
    );

    const failure = await api('get', '/api/health').catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiProblem);
    expect(failure).toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE', requestId: 'req-1' });
  });

  it('keeps the status when an error body is not a problem', async () => {
    server.use(
      http.get(`${BASE}/api/health`, () => new HttpResponse('Bad gateway', { status: 502 })),
    );

    await expect(api('get', '/api/health')).rejects.toMatchObject({ status: 502, code: undefined });
  });

  it('reports status 0 when the API cannot be reached', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.error()));

    await expect(api('get', '/api/health')).rejects.toMatchObject({
      name: 'ApiProblem',
      status: 0,
    });
  });

  it('rejects a response that breaks the contract when validating', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'maybe' })));

    await expect(api('get', '/api/health')).rejects.toThrow();
  });

  it('trusts the response when not validating', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'maybe' })));

    await expect(trusting('get', '/api/health')).resolves.toEqual({ status: 'maybe' });
  });
});
