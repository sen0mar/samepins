// The production server: `node build/server/index.js` (this file is the server bundle's entry,
// vite.config.ts). `pnpm dev` uses React Router's own dev server instead.
import './log-crashes';
import { createRequestHandler } from '@react-router/express';
import { fileURLToPath } from 'node:url';
import { RouterContextProvider } from 'react-router';
import { nonceRouterContext } from '~/lib/csp';
import { loadWebConfig } from '~/lib/server/config.server';
import { errorSettings } from '~/lib/server/error-tracker.server';
import { createWebApp } from './web-app';

const config = loadWebConfig(process.env);

const app = createWebApp({
  errorsTo: errorSettings?.dsn,
  mapStyleUrl: config.MAP_STYLE_URL,
  photosTo: config.PHOTO_UPLOAD_URL,
  clientDir: fileURLToPath(new URL('../client', import.meta.url)),
  renderPage: createRequestHandler({
    build: () => import('virtual:react-router/server-build'),
    mode: config.NODE_ENV,
    getLoadContext: (_req, res) =>
      new RouterContextProvider(new Map([[nonceRouterContext, String(res.locals['cspNonce'])]])),
  }),
});

const server = app.listen(config.PORT, () => {
  console.info(`web listening on port ${String(config.PORT)}`);
});

// Kubernetes sends SIGTERM on a rollout: finish in-flight requests, then exit.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
  });
}
