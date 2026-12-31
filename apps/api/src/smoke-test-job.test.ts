import { MAP_VERSION } from '@samepins/shared';
import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createLogger } from './shared/logger';
import { checkSite, runSmokeTestJob } from './smoke-test-job';

const logger = createLogger('silent');
const PAGE =
  '<!DOCTYPE html><title>Samepins</title><script src="/assets/entry-abc123.js"></script>';

const GUIDE = {
  code: 'SampLeLsbn',
  slug: 'a-trip',
  title: 'A trip',
  summary: 'Three days.',
  language: 'en',
  priceCents: 800,
  isAdult: false,
  countries: ['PT'],
  travelMonth: 5,
  travelYear: 2026,
  lengthDays: 3,
  styles: [],
  budget: { amountMinor: 100, currency: 'EUR', eurCents: 100 },
  hasBudgetTips: false,
  cover: {
    thumbUrl: 'https://samepins.com/photos/a/thumb.webp?Signature=x',
    screenUrl: 'https://samepins.com/photos/a/screen.webp?Signature=x',
    width: 1600,
    height: 1200,
    blurData: null,
  },
  shareImageUrl: null,
  seller: { handle: 'samepins', displayName: 'Samepins', sellerType: 'private' },
  stopCount: 0,
  days: [],
};

interface Site {
  health?: { status: number; body: unknown };
  page?: { status: number; html: string };
  asset?: number;
  tile?: number;
  /** What a photo answers with a signed link, and without one. */
  photo?: { signed: number; plain: number };
}

let server: Server | undefined;

/** A small site; anything not given works. */
async function startSite(site: Site = {}): Promise<string> {
  const { health, page, asset = 200, tile = 200, photo = { signed: 200, plain: 403 } } = site;
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.status(health?.status ?? 200).json(health?.body ?? { status: 'ok' });
  });
  app.get('/', (_req, res) => {
    res.status(page?.status ?? 200).send(page?.html ?? PAGE);
  });
  app.get('/assets/entry-abc123.js', (_req, res) => {
    res.status(asset).type('js').send('1');
  });
  app.get(`/tiles/${MAP_VERSION}/0/0/0`, (_req, res) => {
    res.status(tile).send('a square');
  });

  app.get('/api/v1/public/guides/SampLeLsbn', (_req, res) => {
    res.json(GUIDE);
  });
  app.get('/g/SampLeLsbn/a-trip', (_req, res) => {
    res.send(PAGE);
  });
  app.get('/photos/a/thumb.webp', (req, res) => {
    res.sendStatus(req.query['Signature'] ? photo.signed : photo.plain);
  });

  const listening = app.listen(0, '127.0.0.1');
  server = listening;
  await new Promise((resolve) => listening.once('listening', resolve));

  return `http://127.0.0.1:${String((listening.address() as AddressInfo).port)}`;
}

const check = (siteUrl: string) => checkSite({ siteUrl, logger, attempts: 2, retryDelayMs: 1 });

describe('checkSite', () => {
  afterEach(() => {
    server?.close();
    server = undefined;
  });

  it('passes when the API, the home page and its files answer', async () => {
    await expect(check(await startSite())).resolves.toBeUndefined();
  });

  it.each<[string, Site, RegExp]>([
    ['the API is down', { health: { status: 503, body: {} } }, /\/api\/health.*503/],
    ['the API answers something else', { health: { status: 200, body: {} } }, /\/api\/health/],
    ['visitors see "back soon"', { page: { status: 503, html: 'Back soon' } }, /\/ .*503/],
    ['the page loads no script', { page: { status: 200, html: '<p>Hi</p>' } }, /no script/],
    ["the page's script is missing", { asset: 404 }, /entry-abc123\.js.*404/],
  ])('fails when %s', async (_, site, message) => {
    await expect(check(await startSite(site))).rejects.toThrow(message);
  });

  it('looks at the map only where CloudFront serves it', async () => {
    const siteUrl = await startSite({ tile: 503 });
    const options = { siteUrl, logger, attempts: 2, retryDelayMs: 1 };

    await expect(checkSite(options)).resolves.toBeUndefined();
    await expect(checkSite({ ...options, hasMap: true })).rejects.toThrow(/\/tiles\/.*503/);
  });

  it.each<[string, Site, RegExp | undefined]>([
    ['a signed photo opens and a plain one does not', {}, undefined],
    ['the signature is refused', { photo: { signed: 403, plain: 403 } }, /cover.*403/],
    ['photos open for everyone', { photo: { signed: 200, plain: 200 } }, /without a signed link/],
  ])('looks at a guide: %s', async (_, site, problem) => {
    const siteUrl = await startSite(site);
    const checking = checkSite({
      siteUrl,
      logger,
      attempts: 1,
      retryDelayMs: 1,
      guideCode: 'SampLeLsbn',
    });

    await (problem
      ? expect(checking).rejects.toThrow(problem)
      : expect(checking).resolves.toBeUndefined());
  });

  it('fails when nothing answers at all', async () => {
    await expect(check('http://127.0.0.1:9')).rejects.toThrow(/\/api\/health/);
  });

  it('gives a fresh rollout time: one bad answer is not a failure', async () => {
    let calls = 0;
    const siteUrl = await startSite();
    const flaky: typeof fetch = (input, init) => {
      calls += 1;

      return calls === 1 ? Promise.reject(new Error('reset')) : fetch(input, init);
    };

    await expect(
      checkSite({ siteUrl, logger, attempts: 2, retryDelayMs: 1, fetch: flaky }),
    ).resolves.toBeUndefined();
  });
});

describe('runSmokeTestJob', () => {
  it('tries as often as it is told', async () => {
    const env = { SITE_URL: 'http://127.0.0.1:9', ATTEMPTS: '1' };

    await expect(runSmokeTestJob(env, logger)).rejects.toThrow(/\/api\/health/);
  });

  it('needs the address of the site', async () => {
    await expect(runSmokeTestJob({}, logger)).rejects.toThrow(/SITE_URL/);
  });
});
