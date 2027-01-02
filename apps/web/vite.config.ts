import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { MAP_PROXY, samplePhotos } from './dev-proxy.ts';

/** Where the browser's `/api` calls go in `pnpm dev` (CloudFront + Traefik do it in prod). */
const API_URL = process.env['API_URL'] ?? 'http://127.0.0.1:3000';

/**
 * The libraries every page needs, in one file: it compresses better than ten, and a visitor keeps it
 * across releases that don't change it. A library only some pages use must not be listed here.
 */
const EVERY_PAGE =
  /node_modules\/(react|react-dom|scheduler|react-router|i18next|clsx|class-variance-authority|@radix-ui\/react-slot)\//;

/**
 * For forms and contracts, never for public pages. In a file of its own, or it joins one that they may
 * need one day, like the text field's.
 */
const ZOD = /node_modules\/zod\//;

/** Our own small files that every page needs: one instead of ten, each with its own header. */
const OURS =
  /(packages\/i18n\/src\/resources|packages\/shared\/src\/(localized-path|constants\/(languages|countries|sellers|accounts))|apps\/web\/app\/(lib\/(i18n|session|theme|api|errors|error-tracking|map-style-on-page|utils)|components\/ui\/(button|badge|card)))\b/;

/**
 * What the guide page and the reader share. With a name of its own, or it takes the one of a file in
 * it ("map", like the texts of the map), which the size check leaves out.
 */
const TRIP =
  /apps\/web\/app\/features\/(itinerary|map\/(index|world-map|use-map-canvas|load-map-canvas))\b/;

export default defineConfig({
  plugins: [tailwindcss(), samplePhotos, reactRouter()],
  resolve: { tsconfigPaths: true },
  // Leaves the parts for tracing and debugging out of Sentry's client.
  define: { __SENTRY_DEBUG__: 'false', __SENTRY_TRACING__: 'false' },
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': API_URL, ...MAP_PROXY },
  },
  // The production server (server/app.ts) is the server bundle's entry, so it ships as one
  // file: build/server/index.js.
  //
  // Source maps say which line of ours an error came from. The browser's go to Sentry and never to
  // visitors, so our files don't name them ("hidden"). The server reads its own from its start: the
  // text of our code would only cost memory there.
  environments: {
    client: {
      build: {
        sourcemap: 'hidden',
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: 'libraries', test: EVERY_PAGE },
                { name: 'every-page', test: OURS },
                { name: 'zod', test: ZOD },
                { name: 'trip', test: TRIP },
              ],
            },
          },
        },
      },
    },
    ssr: {
      build: {
        sourcemap: true,
        rollupOptions: { input: './server/app.ts', output: { sourcemapExcludeSources: true } },
      },
    },
  },
});
