import type { ReadBytes } from './read-map-file';
import { readTileAddress, type TileAddress } from './tile-address';
import { NoSuchMap, worldMaps, type Tile } from './world-map';

/** What we read of a request to a Lambda's own address. */
interface Request {
  rawPath: string;
}

/** 30 days: the address holds the map's version, so what it answers never changes. */
const KEEP = 'public, max-age=2592000, immutable';

/** A map that isn't there yet can come any time. */
const KEEP_SHORTLY = 'public, max-age=60';

function answerWith(tile: Tile) {
  if (tile === null)
    return { statusCode: 404, headers: { 'cache-control': KEEP_SHORTLY }, body: '' };

  if (tile === 'empty') return { statusCode: 204, headers: { 'cache-control': KEEP }, body: '' };

  return {
    statusCode: 200,
    headers: {
      'content-type': 'application/vnd.mapbox-vector-tile',
      'content-encoding': 'gzip',
      'cache-control': KEEP,
    },
    body: Buffer.from(tile).toString('base64'),
    isBase64Encoded: true,
  };
}

/**
 * Answers `/tiles/<map version>/{z}/{x}/{y}` with a square of the world map. A failure is thrown:
 * AWS then answers 502 and counts it, and CloudFront keeps that for a few seconds only.
 */
export function createHandler(readBytes: ReadBytes) {
  const maps = worldMaps(readBytes);

  const findTile = async (address: TileAddress): Promise<Tile> => {
    try {
      return await maps.findTile(address);
    } catch (error) {
      if (error instanceof NoSuchMap) return null;

      throw error;
    }
  };

  return async ({ rawPath }: Request) => {
    const address = readTileAddress(rawPath);

    return answerWith(address && (await findTile(address)));
  };
}
