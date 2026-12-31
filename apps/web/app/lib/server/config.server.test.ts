import { describe, expect, it } from 'vitest';
import { DEV_API_URL, loadWebConfig } from './config.server';

describe('loadWebConfig', () => {
  it('defaults to the local API in development', () => {
    expect(loadWebConfig({})).toEqual({
      NODE_ENV: 'development',
      PORT: 4173,
      API_INTERNAL_URL: DEV_API_URL,
      TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    });
  });

  it('reads the port and the API URL', () => {
    const config = loadWebConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      API_INTERNAL_URL: 'http://api.prod.svc:3001',
      TURNSTILE_SITE_KEY: 'site-key',
    });

    expect(config).toMatchObject({ PORT: 8080, API_INTERNAL_URL: 'http://api.prod.svc:3001' });
  });

  it('refuses to start in production without the API URL', () => {
    expect(() => loadWebConfig({ NODE_ENV: 'production' })).toThrow(/API_INTERNAL_URL/);
  });

  it('refuses to start in production with the test key of the bot check', () => {
    expect(() =>
      loadWebConfig({ NODE_ENV: 'production', API_INTERNAL_URL: 'http://api.prod.svc:3001' }),
    ).toThrow(/TURNSTILE_SITE_KEY/);
  });

  it("knows another map's address only when it is given, and only over https", () => {
    const address = 'https://tiles.example.test/styles/liberty';

    expect(loadWebConfig({ MAP_STYLE_URL: address }).MAP_STYLE_URL).toBe(address);
    expect(() => loadWebConfig({ MAP_STYLE_URL: 'http://tiles.example.test' })).toThrow(
      /MAP_STYLE_URL/,
    );
  });

  it('refuses a URL that is not http(s)', () => {
    expect(() => loadWebConfig({ API_INTERNAL_URL: 'ftp://api' })).toThrow(/API_INTERNAL_URL/);
  });
});
