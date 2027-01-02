// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy } from './csp';

const directives = (policy: string) =>
  new Map(
    policy.split(';').map((part) => {
      const [name = '', ...values] = part.trim().split(/\s+/);

      return [name, values];
    }),
  );

describe('contentSecurityPolicy', () => {
  const policy = directives(contentSecurityPolicy('abc123'));

  it('runs only our own scripts, inline scripts carrying the nonce, and the bot check', () => {
    const turnstile = 'https://challenges.cloudflare.com';

    expect(policy.get('script-src')).toEqual(["'self'", "'nonce-abc123'", turnstile]);
    expect(policy.get('frame-src')).toEqual([turnstile]);
  });

  it('falls back to our own origin for everything else', () => {
    expect(policy.get('default-src')).toEqual(["'self'"]);
    expect(policy.get('connect-src')).toEqual(["'self'"]);
    expect(policy.get('object-src')).toEqual(["'none'"]);
  });

  it("lets the browser send errors to Sentry's address, and nowhere else", () => {
    const withErrors = directives(
      contentSecurityPolicy('x', { errorsTo: 'https://key@o1.sentry.test/2' }),
    );

    expect(withErrors.get('connect-src')).toEqual(["'self'", 'https://o1.sentry.test']);
    expect(withErrors.get('default-src')).toEqual(["'self'"]);
  });

  it("lets the map read the other map service's address only when it is switched to it", () => {
    const switched = directives(
      contentSecurityPolicy('x', { mapStyleUrl: 'https://tiles.example.test/styles/liberty' }),
    );

    expect(switched.get('connect-src')).toEqual(["'self'", 'https://tiles.example.test']);
    expect(switched.get('script-src')).not.toContain('https://tiles.example.test');
  });

  it('lets the browser send photos to our bucket, and nowhere else', () => {
    const withPhotos = directives(
      contentSecurityPolicy('x', { photosTo: 'https://photos.example.test' }),
    );

    expect(withPhotos.get('connect-src')).toEqual(["'self'", 'https://photos.example.test']);
    expect(withPhotos.get('img-src')).not.toContain('https://photos.example.test');
  });

  it('allows images from data and blob URLs, and workers from our files and blob URLs', () => {
    expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:']);
    expect(policy.get('worker-src')).toEqual(["'self'", 'blob:']);
  });

  it('cannot be framed and keeps base URLs and forms on our site', () => {
    expect(policy.get('frame-ancestors')).toEqual(["'none'"]);
    expect(policy.get('base-uri')).toEqual(["'none'"]);
    expect(policy.get('form-action')).toEqual(["'self'"]);
  });

  it('never allows unsafe inline or eval scripts', () => {
    expect(contentSecurityPolicy('x')).not.toMatch(/unsafe-(inline|eval)/);
  });
});
