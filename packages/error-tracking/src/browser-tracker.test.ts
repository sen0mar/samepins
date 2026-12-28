import { startFakeSentry, type FakeSentry } from '@samepins/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserTracker } from './browser-tracker';

const PRIVATE = 'madeup';
const OURS = 'https://samepins.com/assets/';

let sentry: FakeSentry;

beforeEach(async () => {
  sentry = await startFakeSentry();
});

afterEach(() => sentry.stop());

function tracker() {
  return createBrowserTracker({ dsn: sentry.dsn, release: 'abc123', ourFiles: OURS });
}

/** An error as Chrome makes it, with calls from these files. */
function errorIn(message: string, ...files: string[]) {
  const calls = files.map((file) => `    at run (${file}:3:14)`);

  return Object.assign(new TypeError(message), {
    stack: [`TypeError: ${message}`, ...calls].join('\n'),
  });
}

const arrived = (count: number) =>
  vi.waitFor(() => {
    expect(sentry.received).toHaveLength(count);
  });

describe('the error tracker of the browser', () => {
  it('sends an error with the place in our file and the release', async () => {
    tracker()(errorIn('boom', `${OURS}root-abc.js`), { route: '/:lang?' });
    await arrived(1);

    expect(sentry.events()[0]).toMatchObject({
      platform: 'javascript',
      release: 'abc123',
      tags: { part: 'browser', route: '/:lang?' },
      sdk: { settings: { infer_ip: 'never' } },
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'boom',
            stacktrace: { frames: [{ filename: `${OURS}root-abc.js`, lineno: 3, colno: 14 }] },
          },
        ],
      },
    });
  });

  it("never sends the page's address, not even as a place in the code", async () => {
    const page = `https://samepins.com/reset/${PRIVATE}?x=${PRIVATE}#token=${PRIVATE}`;
    tracker()(errorIn(`failed at ${page}`, `${OURS}root-abc.js`, page));
    await arrived(1);

    const sent = sentry.received.join('');
    expect(sent).not.toContain(`token`);
    expect(sent).not.toContain(`?x=`);
    expect(JSON.stringify(sentry.events()[0]?.['exception'])).toContain('(not our file)');
    expect(Object.keys(sentry.events()[0] ?? {})).not.toEqual(
      expect.arrayContaining(['request', 'breadcrumbs', 'contexts', 'user']),
    );
  });

  it('leaves out errors of extensions and of scripts that are not ours', async () => {
    const report = tracker();
    report(errorIn('extension', 'chrome-extension://abc/x.js'));
    report('Script error.');
    report(errorIn('ours', `${OURS}root-abc.js`));
    await arrived(1);

    expect(sentry.received[0]).toContain('ours');
  });

  it('sends five different errors per visit at most, each one once', async () => {
    const report = tracker();
    for (let i = 0; i < 20; i += 1) report(errorIn('broken', `${OURS}file-${String(i % 10)}.js`));
    await arrived(5);
  });
});
