import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatRelease, parseRelease, readRelease, RELEASE_FILE } from './release-file.mjs';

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

  it('holds the version of the map Lambda, and still reads a release from before it', () => {
    const withTiles = { ...release, tiles: '12' };

    expect(formatRelease(withTiles)).toContain("      TILES_LAMBDA_VERSION: '12'\n  interval:");
    expect(parseRelease(formatRelease(withTiles))).toEqual(withTiles);
    expect(formatRelease(release)).not.toContain('LAMBDA');
  });

  it('holds the version of the photo Lambda too, and still reads a release with only the first', () => {
    const withBoth = { ...release, tiles: '12', photo: '3' };

    expect(formatRelease(withBoth)).toContain(
      "      TILES_LAMBDA_VERSION: '12'\n      PHOTO_LAMBDA_VERSION: '3'\n  interval:",
    );
    expect(parseRelease(formatRelease(withBoth))).toEqual(withBoth);
  });

  it('still takes the release that is in prod, as it was written', () => {
    const file = readFileSync(RELEASE_FILE, 'utf8');

    expect(formatRelease(parseRelease(file))).toBe(file);
  });

  it.each([
    ['a Lambda version that is no number', { ...release, tiles: '$LATEST' }],
    ['a photo Lambda version that is no number', { ...release, tiles: '12', photo: 'x' }],
    ['a short commit ID', { ...release, commit: 'aaaaaaa' }],
    ['an image without its digest', { ...release, web: commit }],
    ['an image of another commit', { ...release, api: `${'b'.repeat(40)}@${digest}` }],
  ])('refuses %s', (_, broken) => {
    expect(() => parseRelease(formatRelease(broken))).toThrow();
  });

  it('refuses anything next to the release', () => {
    expect(() => parseRelease(`${formatRelease(release)}  EXTRA: value\n`)).toThrow('more than');
  });

  it('makes Flux read that one commit, and only if it is on main', () => {
    const file = formatRelease(release);

    expect(file).toContain(`  ref:\n    branch: main\n    commit: ${commit}\n`);
    expect(file.match(new RegExp(`name: release-${commit}`, 'g'))).toHaveLength(2);
  });
});

describe('readRelease', () => {
  it('reads what an older version of the bot wrote: its open PR must not stop the new one', () => {
    const old = `data:\n  RELEASE_COMMIT: ${commit}\n  API_IMAGE_TAG: ${release.api}\n  WEB_IMAGE_TAG: ${release.web}\n`;

    expect(readRelease(old)).toEqual(release);
  });

  it('refuses a file without a release', () => {
    expect(() => readRelease('kind: ConfigMap\n')).toThrow('RELEASE_COMMIT');
  });
});
