import { MAP_ASSETS, MAP_TILES } from '@samepins/shared';
import type { SymbolLayerSpecification } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import type { MapColours } from './map-colours';
import { mapStyle } from './map-style';

const colours: MapColours = {
  land: '#000001',
  water: '#000002',
  'water-label': '#000003',
  park: '#000004',
  road: '#000005',
  'road-casing': '#000006',
  label: '#000007',
  'label-halo': '#000008',
  boundary: '#000009',
};

const style = mapStyle({ colours, isDark: false, language: 'fr', site: 'https://samepins.test' });

const layer = (id: string) => style.layers.find((one) => one.id === id);

describe('mapStyle', () => {
  it('reads our own tiles, letters and icons', () => {
    expect(style.sources['world']).toMatchObject({
      type: 'vector',
      tiles: [`https://samepins.test${MAP_TILES}`],
      maxzoom: 15,
    });
    expect(style.glyphs).toBe(`https://samepins.test${MAP_ASSETS}/fonts/{fontstack}/{range}.pbf`);
    expect(style.sprite).toBe(`https://samepins.test${MAP_ASSETS}/sprites/v4/light`);
  });

  it('takes the dark icons on a dark page', () => {
    const dark = mapStyle({ colours, isDark: true, language: 'en', site: '' });

    expect(dark.sprite).toMatch(/\/dark$/);
  });

  it('credits OpenStreetMap, as its licence asks', () => {
    expect(style.sources['world']).toHaveProperty(
      'attribution',
      expect.stringContaining('© OpenStreetMap'),
    );
  });

  it('paints with the colours of our design and no others', () => {
    expect(layer('earth')?.paint).toMatchObject({ 'fill-color': colours.land });
    expect(layer('water')?.paint).toMatchObject({ 'fill-color': colours.water });
    expect(layer('roads_major')?.paint).toMatchObject({ 'line-color': colours.road });

    const used = JSON.stringify(style.layers).match(/#[\da-f]{3,8}\b|rgba?\([^)]*\)/gi) ?? [];
    const others = used.filter((colour) => !Object.values(colours).includes(colour));

    expect(others).toEqual([]);
  });

  it('stays quiet: no places of interest, our stops are those', () => {
    const quiet = ['pois', 'roads_shields', 'roads_oneway', 'address_label'];

    expect(style.layers.filter(({ id }) => quiet.includes(id))).toEqual([]);
  });

  it("writes names in the page's language", () => {
    const country = layer('places_country') as SymbolLayerSpecification;

    expect(JSON.stringify(country.layout?.['text-field'])).toContain('name:fr');
  });
});
