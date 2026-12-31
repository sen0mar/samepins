import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const site = { target: 'https://samepins.com', changeOrigin: true };

/** The map's squares, letters and icons: `pnpm dev` and Storybook show those of the real site. */
export const MAP_PROXY = { '/tiles': site, '/assets/map': site };

const PICTURES = fileURLToPath(new URL('../../packages/db/sample-photos', import.meta.url));

/** `/photos/<id>/<size>`: nothing else can be asked for. */
const PICTURE = /^\/photos\/([\da-f-]{36}\/[a-z]+\.(?:webp|jpg))(?:\?|$)/;

/** The sample guide's pictures in `pnpm dev`. In prod they come from CloudFront. */
export const samplePhotos: Plugin = {
  name: 'samepins:sample-photos',
  apply: 'serve',
  configureServer: ({ middlewares }) => {
    middlewares.use((request, response, next) => {
      const file = PICTURE.exec(request.url ?? '')?.[1];
      if (!file) {
        next();
        return;
      }

      createReadStream(`${PICTURES}/${file}`)
        .on('error', () => response.writeHead(404).end())
        .pipe(response);
    });
  },
};
