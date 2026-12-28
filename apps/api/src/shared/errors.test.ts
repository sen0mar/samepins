import express from 'express';
import { pino } from 'pino';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { AppError, notFound, problemHandler } from './errors';

function appWith(error: unknown) {
  const reportError = vi.fn();
  const app = express();
  app.use((req, _res, next) => {
    req.id = 'cf-123';
    next();
  });
  app.get('/guides/:code', () => {
    throw error;
  });
  app.use(notFound);
  app.use(problemHandler({ logger: pino({ level: 'silent' }), reportError }));

  return { app, reportError };
}

describe('what is reported as an error of ours', () => {
  it('is a failure nobody expected, with its route and request, never its address', async () => {
    const bug = new Error('bug');
    const { app, reportError } = appWith(bug);

    const response = await request(app).get('/guides/secret?email=a@b.com');

    expect(response.status).toBe(500);
    expect(reportError).toHaveBeenCalledExactlyOnceWith(bug, {
      route: 'GET /guides/:code',
      requestId: 'cf-123',
    });
  });

  it('is not a page that does not exist', async () => {
    const { app, reportError } = appWith(new Error('bug'));

    await request(app).get('/wp-login.php').expect(404);

    expect(reportError).not.toHaveBeenCalled();
  });

  it('is not an address that cannot be read', async () => {
    const { app, reportError } = appWith(new Error('bug'));

    const response = await request(app).get('/guides/jane-doe%E0');

    expect(response.status).toBe(400);
    expect(response.text).not.toContain('jane');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('is one when another service refused us: its status is not our answer', async () => {
    const { app, reportError } = appWith(Object.assign(new Error('declined'), { statusCode: 402 }));

    await request(app).get('/guides/x').expect(500);

    expect(reportError).toHaveBeenCalledOnce();
  });

  it('is not an answer we chose, like "unavailable": the uptime check watches that', async () => {
    const { app, reportError } = appWith(new AppError(503, 'SERVICE_UNAVAILABLE', 'down'));

    await request(app).get('/guides/x').expect(503);

    expect(reportError).not.toHaveBeenCalled();
  });
});
