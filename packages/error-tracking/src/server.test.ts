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
  const { values } = event?.['exception'] as { values: { stacktrace?: { frames: unknown } }[] };

  return values.map(({ stacktrace }) => stacktrace?.frames);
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
    const message = 'wrong:\n  → at MY_SETTING\n    at meet Jane (kitchen:1:2)\n    at meet Jane';
    await tracker.reportLast(new Error(message));
    await tracker.reportLast(Object.assign(new Error('x'), { stack: `Error: ${message}\n` }));

    const frames = sentry.events().map((event) => JSON.stringify(framesOf(event)));
    expect(frames).toHaveLength(2);
    expect(frames[0]).toContain('server.test.ts');
    expect(frames.join('')).not.toMatch(/MY_SETTING|Jane|kitchen/);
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

  it('never takes a place in the code out of the message, not even a perfect copy of one', async () => {
    const tracker = await trackerFor();
    const quoted = `at x (https://example.com/${PRIVATE}.js:1:2)`;
    await tracker.reportLast(new Error(`wrong:\n    ${quoted}`));

    expect(sentry.received).toHaveLength(1);
    expect(JSON.stringify(framesOf(sentry.events()[0]))).toContain('server.test.ts');
    expect(JSON.stringify(framesOf(sentry.events()[0]))).not.toContain(PRIVATE);
  });

  it('is quick with a message of 100,000 characters', async () => {
    const tracker = await trackerFor();
    const start = performance.now();
    for (const bit of ['a', '/', '1:', '/a:1:', 'node:'])
      tracker.report(new Error(bit.repeat(100_000 / bit.length)));

    expect(performance.now() - start).toBeLessThan(500);
  });

  it('tells errors that name no file of ours apart by their message', async () => {
    const tracker = await trackerFor();
    const outside = (message: string) =>
      Object.assign(new Error(message), {
        stack: `Error: ${message}\n    at connect (node:net:1:2)`,
      });
    tracker.report(outside('connect ECONNREFUSED 10.0.0.7:5432'));
    tracker.report(outside('connect ECONNREFUSED 10.0.0.8:443'));
    await tracker.reportLast(new Error('crash'));

    expect(sentry.received).toHaveLength(3);
  });

  it('sends an error that repeats only once, also when its text changes', async () => {
    const tracker = await trackerFor();
    for (let i = 0; i < 100; i += 1) tracker.report(new Error(`guide ${String(i)} is broken`));
    await tracker.reportLast(new Error('crash'));

    expect(sentry.received).toHaveLength(2);
  });

  it('still sends a crash when nothing else may go out today', async () => {
    const tracker = await trackerFor();
    for (let line = 1; line <= 100; line += 1) {
      const stack = `Error: x\n    at run (/app/a.js:${String(line)}:1)`;
      tracker.report(Object.assign(new Error('x'), { stack }));
    }
    await tracker.reportLast(new Error('crash'));

    expect(sentry.received).toHaveLength(21);
    expect(sentry.received.at(-1)).toContain('crash');
  });

  it('cleans every error inside an error', async () => {
    const tracker = await trackerFor();
    const errors = [new Error(`no ${PRIVATE}@example.com`), new Error('second')];
    await tracker.reportLast(new AggregateError(errors, 'both failed'));

    expect(sentry.received[0]).toContain('both failed');
    expect(sentry.received[0]).toContain('second');
    expect(sentry.received[0]).not.toContain(PRIVATE);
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
