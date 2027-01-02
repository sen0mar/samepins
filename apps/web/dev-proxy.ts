import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const site = { target: 'https://samepins.com', changeOrigin: true };

/** The map's squares, letters and icons: `pnpm dev` and Storybook show those of the real site. */
export const MAP_PROXY = { '/tiles': site, '/assets/map': site };

const PICTURES = fileURLToPath(new URL('../../packages/db/sample-photos', import.meta.url));

/** `/photos/<id>/<size>`: nothing else can be asked for. */
const PICTURE = /^\/photos\/([\da-f-]{36}\/[a-z]+\.(?:webp|jpg))(?:\?|$)/;

/** Where MinIO keeps the photos that were sent on this laptop (.env.example). */
const SENT = 'http://127.0.0.1:9000/samepins-photos/photos';

/** The pictures of `pnpm dev`: the sample guide's, and those sent here. In prod CloudFront has them. */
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
        .on('error', () => response.writeHead(302, { Location: `${SENT}/${file}` }).end())
        .pipe(response);
    });
  },
};
