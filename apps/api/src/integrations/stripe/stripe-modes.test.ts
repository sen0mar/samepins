import { captureLines } from '@samepins/test-utils';
import { expect, it } from 'vitest';
import { createLogger } from '../../shared/logger';
import { createStripeModes } from './stripe-modes';

const setUp = (settings: Parameters<typeof createStripeModes>[0]) => {
  const log = captureLines();
  const modes = createStripeModes(settings, createLogger('info', log.stream));

  return { modes, log: JSON.stringify(log.lines) };
};

it('has a client for each mode that has a key', () => {
  const { modes } = setUp({ testKey: 'sk_test_a', liveKey: 'rk_live_b' });

  expect(modes.test).toBeDefined();
  expect(modes.live).toBeDefined();
});

it('starts without any key: selling is off, and nothing else', () => {
  expect(setUp({ testKey: '' }).modes).toEqual({ test: undefined, live: undefined });
});

it('never takes the key of one mode for the other, and says so without showing it', () => {
  const { modes, log } = setUp({ testKey: 'sk_live_real', liveKey: 'sk_test_fake' });

  expect(modes).toEqual({ test: undefined, live: undefined });
  expect(log).toContain('STRIPE_TEST_SECRET_KEY');
  expect(log).toContain('STRIPE_LIVE_SECRET_KEY');
  expect(log).not.toMatch(/sk_live_real|sk_test_fake/);
});
