import { describe, expect, it } from 'vitest';
import { sameSitePath } from './same-site-path';

describe('sameSitePath', () => {
  it.each(['/library', '/g/abc/kyoto?buy=1', '/es/account#password'])('keeps %s', (path) => {
    expect(sameSitePath(path, '/')).toBe(path);
  });

  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/\t/evil.example',
    '/x/..//evil.example',
    'javascript:alert(1)',
    'library',
    '/sign-in',
    '/es/sign-in?redirect=/es/sign-in',
  ])('replaces %j', (path) => {
    expect(sameSitePath(path, '/home')).toBe('/home');
  });
});
