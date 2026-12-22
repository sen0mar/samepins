import { defineConfig } from 'vitest/config';

// Component tests run in jsdom against MSW (docs/frontend/quality.md "Testing").
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['{app,server}/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./app/test/setup.ts'],
  },
});
