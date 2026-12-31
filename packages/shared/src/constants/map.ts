/**
 * The world map the app uses: the day Protomaps built it. A newer map must be in our bucket before
 * this changes (infra/README.md "World map").
 */
export const MAP_VERSION = '20261231';

/** Where the browser finds a tile, a square of the map. MapLibre fills in the three numbers. */
export const MAP_TILES = `/tiles/${MAP_VERSION}/{z}/{x}/{y}`;

/**
 * The letters and icons drawn on the map: a commit of github.com/protomaps/basemaps-assets. Run the
 * workflow "World map" after changing it.
 */
export const MAP_ASSETS_COMMIT = '028c18f713baecad011301ff7a69acc39bcc2ae7';

/** Where the browser finds them. Each commit has its own folder, because they are kept for a year. */
export const MAP_ASSETS = `/assets/map/${MAP_ASSETS_COMMIT.slice(0, 7)}`;
