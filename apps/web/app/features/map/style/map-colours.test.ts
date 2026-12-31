import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MAP_COLOURS, readMapColours } from './map-colours';

const tokens = readFileSync(
  path.resolve(import.meta.dirname, '../../../../../../design/tokens.css'),
  'utf8',
);

describe('readMapColours', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('style');
  });

  it("reads the page's own colours, so the design has them once", () => {
    for (const [index, name] of MAP_COLOURS.entries())
      document.documentElement.style.setProperty(`--map-${name}`, ` #00000${String(index)}`);

    expect(readMapColours()).toMatchObject({ land: '#000000', water: '#000001' });
  });

  it('only names colours the design has, in light and dark', () => {
    for (const name of MAP_COLOURS)
      expect(tokens.match(new RegExp(`--map-${name}: #`, 'g')), name).toHaveLength(2);
  });
});
