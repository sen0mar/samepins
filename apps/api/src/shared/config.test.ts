import { describe, expect, it } from 'vitest';
import { loadConfig } from './config';

const VALID = {
  DATABASE_URL: 'postgres://rti_app:secret@127.0.0.1:5432/samepins',
  SITE_URL: 'https://samepins.com',
  BETTER_AUTH_SECRET: 'a'.repeat(32),
  IP_HMAC_KEY: 'b'.repeat(32),
  TURNSTILE_SECRET: 'c',
};

describe('loadConfig', () => {
  it('reads the environment and fills in the defaults', () => {
    expect(loadConfig(VALID)).toEqual({
      ...VALID,
      NODE_ENV: 'development',
      PORT: 3000,
      OPS_PORT: 9464,
      LOG_LEVEL: 'info',
      STRIPE_MODE: 'test',
      VAT_SCHEME: 'franchise_en_base',
      SHUTDOWN_DELAY_MS: 5000,
    });
  });

  it('turns numbers given as text into numbers', () => {
    expect(loadConfig({ ...VALID, PORT: '8080', SHUTDOWN_DELAY_MS: '0' })).toMatchObject({
      PORT: 8080,
      SHUTDOWN_DELAY_MS: 0,
    });
  });

  it('refuses a missing or invalid setting, naming it without its value', () => {
    const broken = () => loadConfig({ DATABASE_URL: 'not a url secret', PORT: 'abc' });

    expect(broken).toThrow(/DATABASE_URL/);
    expect(broken).toThrow(/PORT/);
    expect(broken).not.toThrow(/secret/);
  });
});
