import { startFakeSentry, type FakeSentry } from '@samepins/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createErrorTracker } from './server';

const PRIVATE = 'madeup';

let sentry: FakeSentry;

afterEach(() => sentry.stop());

async function trackerFor(options?: { isSilent: boolean }) {
  sentry = await startFakeSentry(options);
  const tracker = createErrorTracker({ dsn: sentry.dsn, release: 'abc123', part: 'api' });
  if (!tracker) throw new Error('no tracker');

  return tracker;
}

/** The places in the code, without the message. */
function framesOf(event: Record<string, unknown> | undefined): unknown {
  const { values } = event?.['exception'] as { values: { stacktrace: { frames: unknown } }[] };

  return values.map(({ stacktrace }) => stacktrace.frames);
}

describe('the error tracker of a server', () => {
  it('sends an error with our line of code, the release and the part of the app', async () => {
    const tracker = await trackerFor();
    await tracker.reportLast(new TypeError('boom'), { route: '/api/health' });

    const [event] = sentry.events();
    expect(event).toMatchObject({
      level: 'error',
      platform: 'node',
      release: 'abc123',
      environment: 'production',
      tags: { part: 'api', route: '/api/health' },
      exception: { values: [{ type: 'TypeError', value: 'boom' }] },
    });
    expect(JSON.stringify(event)).toContain('server.test.ts');
    expect(JSON.stringify(event)).toContain('"lineno":');
  });

  it('sends its cause too', async () => {
    const tracker = await trackerFor();
    await tracker.reportLast(new Error('outer', { cause: new Error('inner') }));

    expect(sentry.received.join('')).toContain('inner');
  });

  it('sends nothing else: no values on the error, no names of machines, no extras', async () => {
    const tracker = await trackerFor();
    const error = Object.assign(new Error(`no ${PRIVATE}@example.com`), {
      params: [PRIVATE],
      headers: { cookie: PRIVATE },
      cause: Object.assign(new Error(`at /x#token=${PRIVATE}`), { body: PRIVATE }),
    });
    await tracker.reportLast(error);
    await tracker.reportLast({ cookie: PRIVATE });

    const [event] = sentry.events();
    expect(sentry.received).toHaveLength(2);
    expect(sentry.received[0]).toContain('at /x');
    expect(sentry.received.join('')).not.toContain(PRIVATE);
    expect(Object.keys(event ?? {}).sort()).toEqual([
      'environment',
      'event_id',
      'exception',
      'level',
      'platform',
      'release',
      'sdk',
      'tags',
      'timestamp',
    ]);
  });

  it('never reads a line of the message as a place in the code', async () => {
    const tracker = await trackerFor();
    await tracker.reportLast(
      new Error('wrong:\n  → at MY_SETTING\n    at meet Jane (home:1:2)\nend'),
    );

    expect(sentry.received).toHaveLength(1);
    expect(JSON.stringify(framesOf(sentry.events()[0]))).toContain('server.test.ts');
    expect(JSON.stringify(framesOf(sentry.events()[0]))).not.toMatch(/MY_SETTING|Jane|home/);
  });

  it("tells Sentry not to guess the visitor's IP address", async () => {
    const tracker = await trackerFor();
    await tracker.reportLast(new Error('boom'));

    expect(sentry.events()[0]).toMatchObject({ sdk: { settings: { infer_ip: 'never' } } });
  });

  it('tells a crash from an error that was handled', async () => {
    const tracker = await trackerFor();
    tracker.report(new Error('handled'));
    await tracker.reportLast(new Error('crash'));

    expect(sentry.received.map((body) => body.includes('"handled":false'))).toEqual([false, true]);
  });

  it('cleans an error first the way its app wants', async () => {
    sentry = await startFakeSentry();
    const tracker = createErrorTracker({
      dsn: sentry.dsn,
      release: 'abc123',
      part: 'api',
      clean: () => new Error('cleaned'),
    });
    await tracker?.reportLast(new Error(PRIVATE));

    expect(sentry.received.join('')).toContain('cleaned');
    expect(sentry.received.join('')).not.toContain(PRIVATE);
  });

  it('sends an error that repeats only once', async () => {
    const tracker = await trackerFor();
    for (let i = 0; i < 5; i += 1) tracker.report(new Error('same'));
    await tracker.reportLast(new Error('other'));

    expect(sentry.received).toHaveLength(2);
  });

  it('waits for a silent Sentry for a second at most', async () => {
    const tracker = await trackerFor({ isSilent: true });
    const start = performance.now();
    await tracker.reportLast(new Error('boom'));

    expect(performance.now() - start).toBeLessThan(1_500);
  });

  it('never throws, whatever it is given', async () => {
    const tracker = await trackerFor();
    const unreadable = new Proxy(new Error('x'), {
      get() {
        throw new Error('no');
      },
    });

    expect(() => {
      tracker.report(unreadable);
    }).not.toThrow();
    await expect(tracker.reportLast(null)).resolves.toBeUndefined();
  });

  it.each([undefined, '', 'not an address'])('does nothing without an address: %s', async (dsn) => {
    sentry = await startFakeSentry();

    expect(createErrorTracker({ dsn, release: 'abc123', part: 'api' })).toBeUndefined();
  });
});
