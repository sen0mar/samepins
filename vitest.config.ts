import { defineConfig } from 'vitest/config';

// Lets `vitest related <files>` (pre-commit hook) find tests in every package.
// `pnpm test` still runs each package through Turborepo.
export default defineConfig({
  test: { projects: ['{apps,lambdas,packages}/*/vitest.config.ts'] },
});
