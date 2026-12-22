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

  it('turns a failure into exit code 1 instead of a crash', async () => {
    await runJob('test', () => Promise.reject(new Error('boom')), { env: {}, logger });

    expect(process.exitCode).toBe(1);
  });
});
