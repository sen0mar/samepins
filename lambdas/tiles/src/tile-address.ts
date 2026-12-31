export interface TileAddress {
  /** The day the world map was built. */
  version: string;
  z: number;
  x: number;
  y: number;
}

/** `MAP_TILES` in packages/shared, filled in. */
const TILE_PATH = /^\/tiles\/(\d{8})\/(\d{1,2})\/(\d{1,8})\/(\d{1,8})$/;

/** The tile that an address asks for, or null if it is no address of a tile. */
export function readTileAddress(path: string): TileAddress | null {
  const [, version, ...numbers] = TILE_PATH.exec(path) ?? [];
  if (!version) return null;

  const [z = 0, x = 0, y = 0] = numbers.map(Number);
  const tilesPerSide = 2 ** z;

  return x < tilesPerSide && y < tilesPerSide ? { version, z, x, y } : null;
}
