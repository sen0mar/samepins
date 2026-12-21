// @ts-check
import { defineConfig } from 'vitest/config';

/** Shared Vitest settings: tests sit next to the code (x.ts + x.test.ts). */
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});
