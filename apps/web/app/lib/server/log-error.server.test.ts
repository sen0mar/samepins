// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorTracker } from './error-tracker.server';
import { logServerError } from './log-error.server';

vi.mock('./error-tracker.server', () => ({ errorTracker: { report: vi.fn() } }));
const report = vi.mocked(errorTracker)?.report;

const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

afterEach(() => vi.clearAllMocks());

function requestTo(path: string, init?: RequestInit) {
  return { request: new Request(`https://samepins.com${path}`, init) };
}

/** What React Router makes when it refuses a request itself. */
function refusal(status: number) {
  return {
    status,
    statusText: 'Refused',
    internal: true,
    data: 'Error: No route matches',
    error: new Error('No route matches'),
  };
}

describe('logServerError', () => {
  it('writes one line for a page that does not exist, without the query string', () => {
    logServerError(refusal(404), requestTo('/wp-includes/wlwmanifest.xml?email=a@b.com'));

    expect(error).not.toHaveBeenCalled();
    expect(info.mock.calls).toEqual([
      [
        '{"level":"info","msg":"request refused","status":404,"method":"GET","path":"/wp-includes/wlwmanifest.xml"}',
      ],
    ]);
  });

  it('does the same for a form sent to a page that takes none', () => {
    logServerError(refusal(405), requestTo('/', { method: 'POST' }));

    expect(error).not.toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
    expect(info).toHaveBeenCalledOnce();
  });

  it('cuts a very long address', () => {
    logServerError(refusal(404), requestTo(`/${'a'.repeat(5_000)}`));

    expect(String(info.mock.calls[0]?.[0]).length).toBeLessThan(400);
  });

  it('keeps the whole stack trace of a real error', () => {
    const bug = new Error('bug');
    logServerError(bug, requestTo('/'));

    expect(error).toHaveBeenCalledExactlyOnceWith(bug);
    expect(report).toHaveBeenCalledExactlyOnceWith(bug);
  });

  it('logs the cause of a failure on our side', () => {
    const failure = refusal(500);
    logServerError(failure, requestTo('/'));

    expect(error).toHaveBeenCalledExactlyOnceWith(failure.error);
  });

  it('says nothing when the visitor has left', () => {
    logServerError(new Error('aborted'), requestTo('/', { signal: AbortSignal.abort() }));

    expect(error).not.toHaveBeenCalled();
  });
});
