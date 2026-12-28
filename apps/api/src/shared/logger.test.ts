import { captureLines } from '@samepins/test-utils';
import { describe, expect, it } from 'vitest';
import { createLogger } from './logger';

function captureLogs() {
  const { lines, stream } = captureLines<Record<string, unknown>>();

  return { lines, logger: createLogger('info', stream) };
}

describe('createLogger', () => {
  it('writes JSON lines with the level and message', () => {
    const { lines, logger } = captureLogs();

    logger.info('hello');

    expect(lines[0]).toMatchObject({ level: 'info', msg: 'hello' });
  });

  it('hides secrets and personal data', () => {
    const { lines, logger } = captureLogs();

    logger.info({
      req: { headers: { authorization: 'Bearer x', cookie: 'session=x', 'stripe-signature': 'x' } },
      res: { headers: { 'set-cookie': 'session=x' } },
      user: { email: 'someone@example.com' },
    });

    expect(JSON.stringify(lines[0])).not.toMatch(/Bearer|session=|someone@/);
  });
});
