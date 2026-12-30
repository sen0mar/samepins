import { describe, expect, it } from 'vitest';
import { localizedPath } from './localized-path';

describe('localizedPath', () => {
  it.each([
    ['en', '/sign-in', '/sign-in'],
    ['es', '/sign-in', '/es/sign-in'],
    ['en', '/', '/'],
    ['fr', '/', '/fr'],
  ])('in %s, %s is %s', (language, path, expected) => {
    expect(localizedPath(language, path)).toBe(expected);
  });
});
