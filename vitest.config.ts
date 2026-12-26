import { defineConfig } from 'vitest/config';

// Runs every package's tests as one project set: `vitest related` in the pre-commit hook and
// `pnpm test:coverage` in CI, which writes one lcov report for the coverage gate.
// `pnpm test` still runs each package through Turborepo.
export default defineConfig({
  test: {
    projects: [
      '{apps,lambdas,packages}/*/vitest.config.ts',
      // Scripts that come with an agent skill.
      { test: { name: 'skills', include: ['.claude/skills/**/*.test.mjs'] } },
      // Code that runs inside CloudFront, and its "back soon" page.
      { test: { name: 'infra', include: ['infra/**/*.test.mjs'] } },
      // Scripts that CI runs.
      { test: { name: 'scripts', include: ['scripts/**/*.test.mjs'] } },
    ],
    coverage: {
      provider: 'v8',
      include: ['{apps,lambdas,packages}/*/src/**', 'apps/web/{app,server}/**'],
      // Test helpers run mostly in global setup, where coverage isn't collected.
      exclude: ['packages/test-utils/**', 'apps/web/app/test/**', '**/*.stories.tsx', '**/*.d.ts'],
      reporter: ['text-summary', 'lcov'],
    },
  },
});
