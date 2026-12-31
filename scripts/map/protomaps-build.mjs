/** One of Protomaps' daily world maps. They ask to copy it once and serve the copy, as we do. */
export function protomapsBuild(version, ask = fetch) {
  const url = `https://build.protomaps.com/${version}.pmtiles`;

  let etag;

  return {
    /** Null when Protomaps no longer has it. */
    async describe() {
      const answer = await ask(url, { method: 'HEAD' });
      if (answer.status === 404) return null;
      if (!answer.ok) throw new Error(`Protomaps answered ${answer.status} about map ${version}`);

      etag = answer.headers.get('etag');

      return {
        size: Number(answer.headers.get('content-length')),
        builtAt: new Date(answer.headers.get('last-modified')),
      };
    },

    async read(offset, length) {
      const answer = await ask(url, {
        headers: {
          range: `bytes=${offset}-${offset + length - 1}`,
          ...(etag && { 'if-match': etag }),
        },
      });

      // 200 would be the whole file, and 412 another one than described.
      if (answer.status !== 206) {
        await answer.body?.cancel();
        throw new Error(`Protomaps answered ${answer.status} instead of a piece of the map`);
      }

      return Buffer.from(await answer.arrayBuffer());
    },
  };
}
