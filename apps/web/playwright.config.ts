import { defineConfig, devices } from '@playwright/test';

// Browser tests against a running deployment (docs/frontend/quality.md "Testing"). CI points
// BASE_URL at the throwaway k3d cluster (docs/infra/ci-cd.md "Environments").
export default defineConfig({
  testDir: './e2e',
  // They need an app that can sell: playwright.journeys.config.ts.
  testIgnore: 'journeys/**',
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env['BASE_URL'] ?? 'http://127.0.0.1:8080',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
});
