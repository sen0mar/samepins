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
    const withErrors = directives(contentSecurityPolicy('x', 'https://key@o1.sentry.test/2'));

    expect(withErrors.get('connect-src')).toEqual(["'self'", 'https://o1.sentry.test']);
    expect(withErrors.get('default-src')).toEqual(["'self'"]);
  });

  it('allows images from data and blob URLs and workers from blob URLs', () => {
    expect(policy.get('img-src')).toEqual(["'self'", 'data:', 'blob:']);
    expect(policy.get('worker-src')).toEqual(['blob:']);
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
