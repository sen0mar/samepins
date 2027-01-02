import { describe, expect, it } from 'vitest';
import { DEV_API_URL, loadWebConfig } from './config.server';

describe('loadWebConfig', () => {
  it('defaults to the local API in development', () => {
    expect(loadWebConfig({})).toEqual({
      NODE_ENV: 'development',
      PORT: 4173,
      SITE_URL: 'http://localhost:5173',
      API_INTERNAL_URL: DEV_API_URL,
      TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    });
  });

  it('reads the port and the API URL', () => {
    const config = loadWebConfig({
      NODE_ENV: 'production',
      PORT: '8080',
      SITE_URL: 'https://samepins.com',
      API_INTERNAL_URL: 'http://api.prod.svc:3001',
      TURNSTILE_SITE_KEY: 'site-key',
    });

    expect(config).toMatchObject({ PORT: 8080, API_INTERNAL_URL: 'http://api.prod.svc:3001' });
  });

  it.each(['SITE_URL', 'API_INTERNAL_URL', 'TURNSTILE_SITE_KEY'])(
    'refuses to start in production without %s',
    (missing) => {
      const settings = {
        SITE_URL: 'https://samepins.com',
        API_INTERNAL_URL: 'http://api.prod.svc:3001',
        TURNSTILE_SITE_KEY: 'site-key',
      };

      expect(() =>
        loadWebConfig({ NODE_ENV: 'production', ...settings, [missing]: undefined }),
      ).toThrow(new RegExp(missing));
    },
  );

  it("knows another map's address only when it is given, and only over https", () => {
    const address = 'https://tiles.example.test/styles/liberty';

    expect(loadWebConfig({ MAP_STYLE_URL: address }).MAP_STYLE_URL).toBe(address);
    expect(() => loadWebConfig({ MAP_STYLE_URL: 'http://tiles.example.test' })).toThrow(
      /MAP_STYLE_URL/,
    );
  });

  it('knows where photos are sent only when it is told', () => {
    const address = 'https://photos.example.test';

    expect(loadWebConfig({}).PHOTO_UPLOAD_URL).toBeUndefined();
    expect(loadWebConfig({ PHOTO_UPLOAD_URL: address }).PHOTO_UPLOAD_URL).toBe(address);
  });

  it('refuses a URL that is not http(s)', () => {
    expect(() => loadWebConfig({ API_INTERNAL_URL: 'ftp://api' })).toThrow(/API_INTERNAL_URL/);
  });
});
