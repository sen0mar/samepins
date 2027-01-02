import { defineConfig } from 'tsup';

// The production build (docs/tech-stack/practices.md "Docker & local dev"): each entry and every
// dependency in one file, so the image needs no node_modules.
export default defineConfig({
  // The server, then one per Kubernetes Job around a release, then all CronJobs.
  entry: [
    'src/server.ts',
    'src/migrate.ts',
    'src/bootstrap.ts',
    'src/clear-pages.ts',
    'src/smoke-test.ts',
    'src/sample-guide.ts',
    'src/cli.ts',
  ],
  format: 'esm',
  platform: 'node',
  target: 'node24',
  clean: true,
  sourcemap: true,
  noExternal: [/.*/],
  // pg's optional native driver: pg only loads it when asked to (we never do).
  external: ['pg-native'],
  // Bundled CommonJS packages call require(); an ES module has none until we make one.
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});
