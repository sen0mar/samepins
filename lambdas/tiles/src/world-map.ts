import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { Compression, PMTiles, ResolvedValueCache, type Source } from 'pmtiles';
import type { ReadBytes } from './read-map-file';
import type { TileAddress } from './tile-address';

const unzip = promisify(gunzip);

/** The bytes of a tile (gzip), `empty` where the map has no data, or null if there is no such tile. */
export type Tile = Uint8Array<ArrayBuffer> | 'empty' | null;

export class NoSuchMap extends Error {}

const toArrayBuffer = (bytes: Uint8Array): ArrayBuffer => Uint8Array.from(bytes).buffer;

/** The lists in the file, which say where each tile is. */
async function openList(data: ArrayBuffer, compression: Compression): Promise<ArrayBuffer> {
  if (compression !== Compression.Gzip) throw new Error('This map is not compressed with gzip');

  return toArrayBuffer(await unzip(data));
}

/** Browsers open a tile themselves, so it stays as it is. */
function leaveClosed(data: ArrayBuffer, compression: Compression): Promise<ArrayBuffer> {
  if (compression !== Compression.Gzip) throw new Error('These tiles are not compressed with gzip');

  return Promise.resolve(data);
}

/** Finds tiles in our world maps, and remembers the lists it has read. */
export function worldMaps(readBytes: ReadBytes) {
  const lists = new ResolvedValueCache(undefined, undefined, openList);

  const sourceOf = (name: string): Source => ({
    getKey: () => name,
    getBytes: async (offset, length) => {
      const bytes = await readBytes(name, { offset, length });
      if (!bytes) throw new NoSuchMap(name);

      return { data: toArrayBuffer(bytes) };
    },
  });

  return {
    async findTile({ version, z, x, y }: TileAddress): Promise<Tile> {
      const map = new PMTiles(sourceOf(`${version}.pmtiles`), lists, leaveClosed);

      if (z > (await map.getHeader()).maxZoom) return null;

      const tile = await map.getZxy(z, x, y);

      return tile ? new Uint8Array(tile.data) : 'empty';
    },
  };
}
