import { gzipSync } from 'node:zlib';
import { zxyToTileId } from 'pmtiles';

/** A tile of the test map: its place, and its content (a real one holds shapes and names). */
interface TestTile {
  at: [z: number, x: number, y: number];
  content: string;
}

const HEADER_BYTES = 127;
const GZIP = 2;
const VECTOR_TILE = 1;

/** Numbers as PMTiles writes them: 7 bits per byte, and the top bit says that more follow. */
function varints(numbers: number[]): Buffer {
  const bytes = numbers.flatMap((number) => {
    const parts: number[] = [];
    let rest = number;

    while (rest > 127) {
      parts.push((rest % 128) + 128);
      rest = Math.floor(rest / 128);
    }

    return [...parts, rest];
  });

  return Buffer.from(bytes);
}

/** A list of where things are. `run`: how many tiles share the content; 0 points to another list. */
function directory(entries: { id: number; run: number; offset: number; length: number }[]): Buffer {
  const ids = entries.map(({ id }, index) => id - (entries[index - 1]?.id ?? 0));

  return gzipSync(
    varints([
      entries.length,
      ...ids,
      ...entries.map(({ run }) => run),
      ...entries.map(({ length }) => length),
      ...entries.map(({ offset }) => offset + 1),
    ]),
  );
}

/**
 * A tiny world map in the format of the real one (PMTiles 3), with its two levels of lists: the
 * first points to a second one, which points to the tiles.
 */
export function worldMapFile(tiles: TestTile[], maxZoom: number): Buffer {
  const contents = tiles.map(({ content }) => gzipSync(content));

  const entries = tiles
    .map(({ at }, index) => ({
      id: zxyToTileId(...at),
      run: 1,
      offset: contents.slice(0, index).reduce((sum, { length }) => sum + length, 0),
      length: contents[index]?.length ?? 0,
    }))
    .sort((a, b) => a.id - b.id);

  const leaf = directory(entries);
  const root = directory([{ id: 0, run: 0, offset: 0, length: leaf.length }]);
  const leafAt = HEADER_BYTES + root.length;
  const tilesAt = leafAt + leaf.length;

  const header = Buffer.alloc(HEADER_BYTES);
  header.write('PMTiles');
  header.writeUInt8(3, 7);

  const numbers = [HEADER_BYTES, root.length, 0, 0, leafAt, leaf.length, tilesAt];
  numbers.forEach((number, index) => header.writeBigUInt64LE(BigInt(number), 8 + index * 8));

  header.set([1, GZIP, GZIP, VECTOR_TILE, 0, maxZoom], 96);

  return Buffer.concat([header, root, leaf, ...contents]);
}
