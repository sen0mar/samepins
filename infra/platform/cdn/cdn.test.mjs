import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { handler as backSoon } from './back-soon.mjs';

/** CloudFront Functions are plain scripts with a global `handler`, not modules. */
const loadEdgeFunction = (file) => {
  const code = readFileSync(new URL(file, import.meta.url), 'utf8');

  return runInNewContext(`${code}; handler`);
};

const visit = ({ host, uri = '/', querystring = {} }) => ({
  request: { method: 'GET', uri, querystring, headers: { host: { value: host } } },
});

describe('main address redirect', () => {
  const handler = loadEdgeFunction('./main-address.js');

  it('lets a visit to samepins.com through unchanged', () => {
    const event = visit({ host: 'samepins.com', uri: '/guides' });

    expect(handler(event)).toBe(event.request);
  });

  it.each(['www.samepins.com', 'd111111abcdef8.cloudfront.net'])(
    'sends %s to the main address for good',
    (host) => {
      const response = handler(visit({ host, uri: '/es/guides' }));

      expect(response.statusCode).toBe(301);
      expect(response.headers.location.value).toBe('https://samepins.com/es/guides');
    },
  );

  it('keeps the filters, also repeated and empty ones', () => {
    const querystring = {
      country: { value: 'JP' },
      styles: { value: 'food', multiValue: [{ value: 'food' }, { value: 'city%20life' }] },
      demo: { value: '' },
    };

    const response = handler(visit({ host: 'www.samepins.com', uri: '/guides', querystring }));

    expect(response.headers.location.value).toBe(
      'https://samepins.com/guides?country=JP&styles=food&styles=city%20life&demo=',
    );
  });

  it('never leaves our site, whatever the path looks like', () => {
    const response = handler(visit({ host: 'www.samepins.com', uri: '//evil.example/x' }));

    expect(new URL(response.headers.location.value).host).toBe('samepins.com');
  });
});

describe('CloudFront Functions', () => {
  // Their runtime is smaller than Node: AWS's list of array methods has neither of these.
  it.each(['./main-address.js', './photos-closed.js'])('%s only uses what AWS lists', (file) => {
    const code = readFileSync(new URL(file, import.meta.url), 'utf8');

    expect(code).not.toMatch(/\.flat(Map)?\(/);
  });
});

describe('closed photos', () => {
  it('refuses every photo', () => {
    const response = loadEdgeFunction('./photos-closed.js')(
      visit({ host: 'samepins.com', uri: '/photos/a/screen.webp' }),
    );

    expect(response.statusCode).toBe(403);
  });
});

describe('"back soon" page', () => {
  it('says the site is down for a moment, so search engines keep our pages', async () => {
    const response = await backSoon();

    expect(response.statusCode).toBe(503);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('is a complete page that loads nothing else', async () => {
    const { body, headers } = await backSoon();

    expect(headers['content-type']).toBe('text/html; charset=utf-8');
    expect(body).toContain('Back soon');
    expect(body).not.toMatch(/<script|<link|<img|src=|url\(/);
  });
});
