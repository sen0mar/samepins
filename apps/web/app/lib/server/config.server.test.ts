import { describe, expect, it } from 'vitest';
import { DEV_API_URL, loadWebConfig } from './config.server';

describe('loadWebConfig', () => {
  it('defaults to the local API in development', () => {
    expect(loadWebConfig({})).toEqual({
      NODE_ENV: 'development',
      PORT: 4173,
      API_INTERNAL_URL: DEV_API_URL,
    });
  });

  it('reads the port and the API URL', () => {
    const config = loadWebConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      API_INTERNAL_URL: 'http://api.prod.svc:3001',
    });

    expect(config).toMatchObject({ PORT: 8080, API_INTERNAL_URL: 'http://api.prod.svc:3001' });
  });

  it('refuses to start in production without the API URL', () => {
    expect(() => loadWebConfig({ NODE_ENV: 'production' })).toThrow(/API_INTERNAL_URL/);
  });

  it('refuses a URL that is not http(s)', () => {
    expect(() => loadWebConfig({ API_INTERNAL_URL: 'ftp://api' })).toThrow(/API_INTERNAL_URL/);
  });
});
