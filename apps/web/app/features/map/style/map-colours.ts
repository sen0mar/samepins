/** The `--map-*` colours of design/tokens.css that the map is painted with. */
export const MAP_COLOURS = [
  'land',
  'water',
  'water-label',
  'park',
  'road',
  'road-casing',
  'label',
  'label-halo',
  'boundary',
] as const;

export type MapColours = Record<(typeof MAP_COLOURS)[number], string>;

/** As the page has them now: light or dark. A map can't read CSS itself. */
export function readMapColours(): MapColours {
  const css = getComputedStyle(document.documentElement);
  const colours = MAP_COLOURS.map((name) => [name, css.getPropertyValue(`--map-${name}`).trim()]);

  return Object.fromEntries(colours) as MapColours;
}
