import { reactRouter } from '@react-router/dev/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

/** Where the browser's `/api` calls go in `pnpm dev` (CloudFront + Traefik do it in prod). */
const API_URL = process.env['API_URL'] ?? 'http://127.0.0.1:3000';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [tailwindcss(), process.env['STORYBOOK'] ? null : reactRouter()],
  resolve: { tsconfigPaths: true },
  server: { port: 5173, strictPort: true, proxy: { '/api': API_URL } },
  // The production server (server/app.ts) is the server bundle's entry, so it ships as one file.
  build: isSsrBuild ? { rollupOptions: { input: './server/app.ts' } } : {},
}));
