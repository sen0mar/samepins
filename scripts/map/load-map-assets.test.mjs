import { describe, expect, it } from 'vitest';
import { MAP_ASSETS } from '../../packages/shared/src/constants/map.ts';
import { fakeShell } from '../shared/fake-shell.mjs';
import { loadMapAssets } from './load-map-assets.mjs';

describe('loadMapAssets', () => {
  it('copies one exact version of the letters and icons to where the app looks for them', () => {
    const { commands, run } = fakeShell();

    loadMapAssets(run);

    expect(commands[0]).toMatch(
      /codeload\.github\.com\/protomaps\/basemaps-assets\S+[0-9a-f]{40}$/,
    );

    const copies = commands.filter((line) => line.startsWith('aws s3 cp'));
    expect(copies).toHaveLength(4);

    for (const line of copies) {
      expect(line).toContain(`s3://samepins-site${MAP_ASSETS}/`);
      expect(line).toContain('--no-overwrite');
      expect(line).toContain('max-age=31536000, immutable');
    }
  });

  it('fails when a step fails: letters would be missing on the map', () => {
    const { run } = fakeShell({ 'aws s3 cp': new Error('AccessDenied') });

    expect(() => loadMapAssets(run)).toThrow('AccessDenied');
  });
});
