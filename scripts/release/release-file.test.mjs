import { describe, expect, it } from 'vitest';
import { formatRelease, parseRelease } from './release-file.mjs';

const commit = 'a'.repeat(40);
const digest = `sha256:${'1'.repeat(64)}`;
const release = { commit, api: `${commit}@${digest}`, web: `${commit}@${digest}` };

describe('release file', () => {
  it('reads back what it wrote', () => {
    expect(parseRelease(formatRelease(release))).toEqual(release);
  });

  it('accepts images that were built again for the same commit', () => {
    const rebuilt = { ...release, api: `${commit}-123@${digest}` };

    expect(parseRelease(formatRelease(rebuilt))).toEqual(rebuilt);
  });

  it.each([
    ['a short commit ID', { ...release, commit: 'aaaaaaa' }],
    ['an image without its digest', { ...release, web: commit }],
    ['an image of another commit', { ...release, api: `${'b'.repeat(40)}@${digest}` }],
  ])('refuses %s', (_, broken) => {
    expect(() => parseRelease(formatRelease(broken))).toThrow();
  });

  it('refuses anything next to the release', () => {
    expect(() => parseRelease(`${formatRelease(release)}  EXTRA: value\n`)).toThrow('more than');
  });
});
