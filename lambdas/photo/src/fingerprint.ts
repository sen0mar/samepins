import type { Sharp } from 'sharp';

/** The picture is made this small first, so only its big shapes count. */
const SIDE = 32;

/** How many waves we look at, each way: 8 × 8 = 64 bits. */
const WAVES = 8;

/** `cos` of each wave at each place. The first wave is left out: it only says how bright it all is. */
const COSINES = Array.from({ length: WAVES }, (_, wave) =>
  Array.from({ length: SIDE }, (__, at) =>
    Math.cos(((2 * at + 1) * (wave + 1) * Math.PI) / (2 * SIDE)),
  ),
);

/**
 * What a picture looks like, in 64 bits (a "perceptual hash"): a smaller or recompressed copy differs
 * in a few bits at most. Each bit says if one wave of light and dark is stronger than most. As a signed
 * number in text, for Postgres' `bigint`.
 *
 * Never change how it is made: photos that are here already would no longer match their copies.
 */
export async function fingerprintOf(picture: Sharp): Promise<string> {
  const light = await picture
    .clone()
    .greyscale()
    .resize(SIDE, SIDE, { fit: 'fill' })
    .raw()
    .toBuffer();

  const waves = COSINES.flatMap((down) => COSINES.map((across) => strengthOf(light, down, across)));
  const middle = median(waves);
  const bits = waves.map((strength) => (strength > middle ? '1' : '0')).join('');

  return BigInt.asIntN(64, BigInt(`0b${bits}`)).toString();
}

function strengthOf(light: Buffer, down: number[], across: number[]): number {
  let sum = 0;

  for (const [y, vertical] of down.entries()) {
    for (const [x, horizontal] of across.entries()) {
      sum += (light[y * SIDE + x] ?? 0) * vertical * horizontal;
    }
  }

  return sum;
}

function median(numbers: number[]): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  const half = sorted.length / 2;

  return ((sorted[half - 1] ?? 0) + (sorted[half] ?? 0)) / 2;
}
