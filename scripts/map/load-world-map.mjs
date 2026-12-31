#!/usr/bin/env node
// Copies one of Protomaps' world maps (over 100 GB) into our bucket, piece by piece, without ever
// holding more than a few pieces (infra/README.md "World map"). Stopped halfway? Run it again: it
// sends only what is missing. S3 throws the pieces away after 7 days.
// Run: node scripts/map/load-world-map.mjs <version, e.g. 20261231>
// CI: .github/workflows/world-map.yml
import { setTimeout as wait } from 'node:timers/promises';
import { protomapsBuild } from './protomaps-build.mjs';
import { mapBucket } from './map-bucket.mjs';

const TRIES = 4;

/** S3 takes 10,000 parts at most, so a map of 140 GB needs parts of 14 MB or more. */
const DEFAULTS = { partBytes: 64 * 1024 * 1024, atOnce: 8, waitMs: 5000 };

function cutInParts(size, partBytes) {
  return Array.from({ length: Math.ceil(size / partBytes) }, (_, index) => {
    const offset = index * partBytes;

    return { number: index + 1, offset, length: Math.min(partBytes, size - offset) };
  });
}

/** The parts an earlier run sent, or none if they can't be part of this file. */
async function findSentParts({ unfinished, builtAt, parts }, bucket) {
  if (!unfinished || unfinished.startedAt < builtAt) return null;

  const sent = await bucket.listParts(unfinished.id);
  const fits = [...sent].every(([number, { size }]) => parts[number - 1]?.length === size);

  return fits ? sent : null;
}

async function copyPart({ id, part, waitMs }, { source, bucket }) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const body = await source.read(part.offset, part.length);
      if (body.length !== part.length)
        throw new Error(`part ${part.number}: ${body.length} of ${part.length} bytes arrived`);

      return await bucket.sendPart(id, part.number, body);
    } catch (error) {
      if (attempt === TRIES) throw error;

      await wait(waitMs * attempt);
    }
  }
}

/** Runs `work` for every item, `atOnce` at a time. After a failure, nothing new starts. */
async function forEach(items, atOnce, work) {
  const waiting = [...items];

  const worker = async () => {
    while (waiting.length > 0) {
      try {
        await work(waiting.shift());
      } catch (error) {
        waiting.length = 0;
        throw error;
      }
    }
  };

  await Promise.all(Array.from({ length: atOnce }, worker));
}

export async function loadWorldMap(settings, { source, bucket, log = () => undefined }) {
  const { partBytes, atOnce, waitMs } = { ...DEFAULTS, ...settings };
  const build = await source.describe();
  const stored = await bucket.sizeOf();
  if (!build && stored === null) throw new Error('Protomaps has no such map: it keeps them a week');

  const { size, builtAt } = build ?? { size: stored };
  if (stored === size) return 'Nothing to do: this map is already in the bucket.';
  if (stored !== null) throw new Error(`the map in the bucket has another size: ${stored} bytes`);

  const parts = cutInParts(size, partBytes);
  const unfinished = await bucket.findUnfinished();
  const earlier = await findSentParts({ unfinished, builtAt, parts }, bucket);

  const { id } = earlier ? unfinished : await bucket.start();
  const missing = parts.filter(({ number }) => !earlier?.has(number));
  let done = parts.length - missing.length;
  log(`${size} bytes in ${parts.length} parts, ${done} of them already there`);

  await forEach(missing, atOnce, async (part) => {
    await copyPart({ id, part, waitMs }, { source, bucket });
    done += 1;
    if (done % 50 === 0) log(`${done} of ${parts.length} parts`);
  });

  const sent = await bucket.listParts(id);
  await bucket.finish(
    id,
    parts.map(({ number }) => ({ number, tag: sent.get(number).tag })),
  );

  if ((await bucket.sizeOf()) !== size) throw new Error('the map in the bucket is not complete');

  return `The map is loaded: ${size} bytes.`;
}

if (import.meta.main) {
  const [version = ''] = process.argv.slice(2);

  if (!/^\d{8}$/.test(version)) {
    console.error('usage: node scripts/map/load-world-map.mjs <version, e.g. 20261231>');
    process.exit(2);
  }

  const result = await loadWorldMap(
    {},
    {
      source: protomapsBuild(version),
      bucket: mapBucket(version),
      log: (line) => console.info(line),
    },
  );

  console.info(result);
}
