import { defineContract, getHealth } from '@samepins/shared';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { server } from '~/test/msw';
import { createApiClient } from './api-client';
import { ApiProblem } from './api-problem';

const BASE = 'http://api.test';

const api = createApiClient({ baseUrl: BASE, validateResponses: true });

const renameGuide = defineContract({
  method: 'patch',
  path: '/api/v1/guides/:code',
  auth: 'public',
  summary: 'test contract',
  params: z.object({ code: z.string() }),
  query: z.object({ lang: z.string() }),
  body: z.object({ title: z.string() }),
  response: z.object({ title: z.string() }),
});

const problem = (status: number, body: object) =>
  HttpResponse.json(body, { status, headers: { 'Content-Type': 'application/problem+json' } });

describe('createApiClient', () => {
  it('calls the contract path and returns the parsed body', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'ok' })));

    await expect(api(getHealth)).resolves.toEqual({ status: 'ok' });
  });

  it('fills path params, the query string and a JSON body', async () => {
    server.use(
      http.patch(`${BASE}/api/v1/guides/:code`, async ({ params, request }) => {
        const { title } = (await request.json()) as { title: string };
        const lang = new URL(request.url).searchParams.get('lang') ?? '';

        return HttpResponse.json({ title: `${String(params['code'])} ${lang} ${title}` });
      }),
    );

    const result = await api(renameGuide, {
      params: { code: 'a b' },
      query: { lang: 'es' },
      body: { title: 'Kyoto' },
    });

    expect(result).toEqual({ title: 'a b es Kyoto' });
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

    const failure = await api(getHealth).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiProblem);
    expect(failure).toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE', requestId: 'req-1' });
  });

  it('keeps the status when an error body is not a problem', async () => {
    server.use(
      http.get(`${BASE}/api/health`, () => new HttpResponse('Bad gateway', { status: 502 })),
    );

    await expect(api(getHealth)).rejects.toMatchObject({ status: 502, code: undefined });
  });

  it('reports status 0 when the API cannot be reached', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.error()));

    await expect(api(getHealth)).rejects.toMatchObject({ name: 'ApiProblem', status: 0 });
  });

  it('rejects a response that breaks the contract when validating', async () => {
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'maybe' })));

    await expect(api(getHealth)).rejects.toThrow();
  });

  it('trusts the response when not validating', async () => {
    const fast = createApiClient({ baseUrl: BASE, validateResponses: false });
    server.use(http.get(`${BASE}/api/health`, () => HttpResponse.json({ status: 'maybe' })));

    await expect(fast(getHealth)).resolves.toEqual({ status: 'maybe' });
  });
});
