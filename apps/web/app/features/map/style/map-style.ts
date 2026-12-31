import { layers } from '@protomaps/basemaps';
import { MAP_ASSETS, MAP_TILES, type Language } from '@samepins/shared';
import type { StyleSpecification } from 'maplibre-gl';
import type { MapColours } from './map-colours';
import { mapFlavor } from './map-flavor';

const SOURCE = 'world';

/** The most detailed squares the world map has. Closer in, the browser enlarges these. */
const MAX_TILE_ZOOM = 15;

/** Its licence asks for this credit, always visible (docs/frontend/platform.md "Maps"). */
const CREDIT =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';

/** What would compete with our pins: shops and sights, road numbers, arrows, house numbers. */
const LEFT_OUT = ['pois', 'roads_shields', 'roads_oneway', 'address_label'];

export interface MapStyleOptions {
  colours: MapColours;
  isDark: boolean;
  /** Places are named in this language where OpenStreetMap knows the name. */
  language: Language;
  /** This site's address: a map's worker can't complete a relative one. */
  site: string;
}

/** Our map: Protomaps' drawing rules, our colours and our own files. */
export function mapStyle({ colours, isDark, language, site }: MapStyleOptions): StyleSpecification {
  const all = layers(SOURCE, mapFlavor(colours), { lang: language });

  return {
    version: 8,
    sources: {
      [SOURCE]: {
        type: 'vector',
        tiles: [`${site}${MAP_TILES}`],
        maxzoom: MAX_TILE_ZOOM,
        attribution: CREDIT,
      },
    },
    glyphs: `${site}${MAP_ASSETS}/fonts/{fontstack}/{range}.pbf`,
    sprite: `${site}${MAP_ASSETS}/sprites/v4/${isDark ? 'dark' : 'light'}`,
    layers: all.filter(({ id }) => !LEFT_OUT.includes(id)),
  };
}
