import { ROLES } from '@samepins/db';
import { problemSchema } from '@samepins/shared';
import { createTestDatabase, type TestDatabase } from '@samepins/test-utils';
import pino from 'pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp, type AppDeps } from './app';
import { createHealthService } from './modules/health';
import { SITE_URL, testAppDeps } from './test/app-deps';
import { createPool, pingDatabase, type Pool } from './shared/db';

const silent = pino({ level: 'silent' });

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function buildApp(pool: Pool, change: Partial<AppDeps> = {}) {
  const health = createHealthService({ pingDatabase: () => pingDatabase(pool) });

  return { health, ...createApp({ ...testAppDeps(pool).deps, health, ...change }) };
}

describe('the API app', () => {
  let database: TestDatabase;
  let pool: Pool;
  let built: ReturnType<typeof buildApp>;

  beforeAll(async () => {
    database = await createTestDatabase();
    pool = createPool(database.urlFor(ROLES.app), silent);
    built = buildApp(pool);
  });

  afterAll(async () => {
    await pool.end();
    await database.drop();
  });

  describe('GET /api/health', () => {
    it('answers ok when the database is reachable, never cached', async () => {
      const response = await request(built.app).get('/api/health');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ status: 'ok' });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it("returns CloudFront's request id, or a new UUIDv7", async () => {
      const fromCloudFront = await request(built.app)
        .get('/api/health')
        .set('X-Amz-Cf-Id', 'cf-123');
      const generated = await request(built.app).get('/api/health');

      expect(fromCloudFront.headers['x-request-id']).toBe('cf-123');
      expect(generated.headers['x-request-id']).toMatch(UUID_V7);
    });

    it('answers 503 with a problem when the database is unreachable', async () => {
      const deadPool = createPool('postgres://nobody:x@127.0.0.1:1/none', silent);
      const { app } = buildApp(deadPool);

      const response = await request(app).get('/api/health');

      expect(response.status).toBe(503);
      expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
      expect(problemSchema.parse(response.body).code).toBe('SERVICE_UNAVAILABLE');

      await deadPool.end();
    });
  });

  it('answers unknown routes with a 404 problem carrying the request id', async () => {
    const response = await request(built.app).get('/api/v1/nope').set('X-Amz-Cf-Id', 'cf-404');

    expect(response.status).toBe(404);
    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'NOT_FOUND',
      requestId: 'cf-404',
    });
  });

  describe('a request it cannot read', () => {
    it.each([
      ['an unknown alphabet', { 'Content-Type': 'application/json; charset=madeup' }, 415],
      ['an unknown compression', { 'Content-Encoding': 'madeup' }, 415],
      ['a broken compression', { 'Content-Encoding': 'gzip' }, 400],
    ])("is the sender's mistake, not an error of ours: %s", async (_name, headers, status) => {
      const reportError = vi.fn();
      const { app } = buildApp(pool, { reportError });

      const response = await request(app)
        .post('/api/health')
        .set({ Origin: SITE_URL, 'Content-Type': 'application/json', ...headers })
        .send('{"a":1}');

      expect(response.status).toBe(status);
      expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
      expect(response.text).not.toMatch(/madeup/i);
      expect(reportError).not.toHaveBeenCalled();
    });
  });

  it('reports a failure nobody expected', async () => {
    const reportError = vi.fn();
    const bug = new Error('bug');
    const fail = () => Promise.reject(bug);
    const health = { ...built.health, isReady: fail, isDatabaseUp: fail };
    const { app } = buildApp(pool, { health, reportError });

    await request(app).get('/api/health').expect(500);

    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      bug,
      expect.objectContaining({ route: 'GET /api/health' }),
    );
  });

  it('serves the OpenAPI document and its Scalar page', async () => {
    const document = await request(built.app).get('/api/docs/openapi.json');
    const page = await request(built.app).get('/api/docs');

    expect(document.body).toHaveProperty(['paths', '/api/health', 'get']);
    expect(page.status).toBe(200);
    expect(page.headers['content-type']).toMatch(/text\/html/);
  });

  describe('probes on the ops port', () => {
    it('says live, and ready until shutdown begins', async () => {
      const { opsApp, health } = buildApp(pool);

      await request(opsApp).get('/health/live').expect(200);
      await request(opsApp).get('/health/ready').expect(200);

      health.beginShutdown();

      await request(opsApp).get('/health/ready').expect(503);
      await request(opsApp).get('/health/live').expect(200);
    });

    it('are not served on the public port', async () => {
      await request(built.app).get('/health/live').expect(404);
    });
  });
});
