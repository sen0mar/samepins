import { defineConfig } from 'vitest/config';

// Runs every package's tests as one project set: `vitest related` in the pre-commit hook and
// `pnpm test:coverage` in CI, which writes one lcov report for the coverage gate.
// `pnpm test` still runs each package through Turborepo.
export default defineConfig({
  test: {
    projects: ['{apps,lambdas,packages}/*/vitest.config.ts'],
    coverage: {
      provider: 'v8',
      include: ['{apps,lambdas,packages}/*/src/**'],
      // Test helpers run mostly in global setup, where coverage isn't collected.
      exclude: ['packages/test-utils/**'],
      reporter: ['text-summary', 'lcov'],
    },
  },
});
