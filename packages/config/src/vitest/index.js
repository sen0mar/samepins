// @ts-check
import { defineConfig } from 'vitest/config';

/**
 * Shared Vitest settings: tests sit next to the code (x.ts + x.test.ts).
 * Coverage is measured from the root config (vitest.config.ts), across all packages at once.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
  },
});
