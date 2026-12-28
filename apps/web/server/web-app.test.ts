// @vitest-environment node
import type { RequestHandler } from 'express';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createWebApp } from './web-app';

const clientDir = mkdtempSync(join(tmpdir(), 'web-client-'));
mkdirSync(join(clientDir, 'assets'));
writeFileSync(join(clientDir, 'assets', 'entry-abc.js'), 'console.log(1)');
writeFileSync(join(clientDir, 'favicon.svg'), '<svg/>');

/** Stands in for React Router: echoes the nonce it was given. */
const renderPage: RequestHandler = (_req, res) => {
  res.type('html').send(`<script nonce="${String(res.locals['cspNonce'])}"></script>`);
};

const app = createWebApp({ clientDir, renderPage });

describe('createWebApp', () => {
  it('counts the errors of browsers only when they can be sent', async () => {
    const question = `/errors/may-send/${'a'.repeat(64)}`;
    const withSentry = createWebApp({
      clientDir,
      renderPage,
      errorsTo: 'https://k@errors.invalid/1',
    });

    expect((await request(withSentry).get(question)).body).toEqual({ maySend: true });
    expect((await request(app).get(question)).text).toContain('<script');
  });

  it('renders pages with a CSP whose nonce matches the page', async () => {
    const response = await request(app).get('/');
    const nonce = /nonce="([^"]+)"/.exec(response.text)?.[1];

    expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
    expect(response.headers['content-security-policy']).toContain(`'nonce-${String(nonce)}'`);
  });

  it("allows Sentry's address in the browser once it is set", async () => {
    const withErrors = createWebApp({
      clientDir,
      renderPage,
      errorsTo: 'https://k@o1.sentry.test/2',
    });
    const response = await request(withErrors).get('/');

    expect(response.headers['content-security-policy']).toContain('https://o1.sentry.test');
  });

  it('uses a fresh nonce for every response', async () => {
    const [first, second] = await Promise.all([request(app).get('/'), request(app).get('/')]);

    expect(first.headers['content-security-policy']).not.toBe(
      second.headers['content-security-policy'],
    );
  });

  it('sends the other security headers and hides Express', async () => {
    const response = await request(app).get('/es');

    expect(response.headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    });
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('serves hashed assets as immutable for a year', async () => {
    const response = await request(app).get('/assets/entry-abc.js');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('serves other public files for an hour', async () => {
    const response = await request(app).get('/favicon.svg');

    expect(response.headers['cache-control']).toBe('public, max-age=3600');
  });

  it('answers a missing asset with a plain 404, without rendering a page', async () => {
    const response = await request(app).get('/assets/gone.js');

    expect(response.status).toBe(404);
    expect(response.text).not.toContain('<script');
  });

  it('answers the Kubernetes probe without rendering a page or calling the API', async () => {
    const response = await request(app).get('/health/live');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['cache-control']).toBe('no-store');
  });
});
