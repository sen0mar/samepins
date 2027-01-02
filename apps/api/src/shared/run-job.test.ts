import { afterEach, describe, expect, it } from 'vitest';
import { createLogger } from './logger';
import { runJob } from './run-job';

const logger = createLogger('silent');

describe('runJob', () => {
  afterEach(() => {
    process.exitCode = undefined;
  });

  it('gives the job the environment and leaves the exit code alone on success', async () => {
    let seen: string | undefined;

    await runJob('test', (env) => Promise.resolve(void (seen = env['NAME'])), {
      env: { NAME: 'x' },
      logger,
    });

    expect(seen).toBe('x');
    expect(process.exitCode).toBeUndefined();
  });

  it('retries while the database cannot be reached yet, then succeeds', async () => {
    let calls = 0;
    const job = () => {
      calls += 1;

      return calls < 3 ? Promise.reject(refused()) : Promise.resolve();
    };

    await runJob('test', job, { env: {}, logger, retryDelayMs: 1 });

    expect(calls).toBe(3);
    expect(process.exitCode).toBeUndefined();
  });

  it.each([
    ['inside another error', () => new TypeError('fetch failed', { cause: refused() }), 2],
    ['not at all', () => new Error('wrong', { cause: new Error('really wrong') }), 1],
  ])('looks for the reason: %s', async (_where, error, expected) => {
    let calls = 0;
    const job = () => {
      calls += 1;

      return calls === 1 ? Promise.reject(error()) : Promise.resolve();
    };

    await runJob('test', job, { env: {}, logger, retryDelayMs: 1 });

    expect(calls).toBe(expected);
  });

  it('gives up after the last retry', async () => {
    let calls = 0;
    const job = () => {
      calls += 1;

      return Promise.reject(refused());
    };

    await runJob('test', job, { env: {}, logger, retryDelayMs: 1 });

    expect(calls).toBe(10);
    expect(process.exitCode).toBe(1);
  });

  it('turns a failure into exit code 1 instead of a crash', async () => {
    await runJob('test', () => Promise.reject(new Error('boom')), { env: {}, logger });

    expect(process.exitCode).toBe(1);
  });
});

/** What pg throws while Postgres, or the network policy letting this pod in, isn't ready. */
function refused(): Error {
  return Object.assign(new Error('connect ECONNREFUSED 10.43.0.1:5432'), { code: 'ECONNREFUSED' });
}
