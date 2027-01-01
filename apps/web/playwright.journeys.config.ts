import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

// The journeys of a visitor from start to end, against the stack of deploy/e2e/up.sh
// (docs/infra/ci-cd.md "The browser journey").
export default defineConfig(base, {
  testDir: './e2e/journeys',
  testIgnore: [],
  timeout: 90_000,
  use: { baseURL: 'http://127.0.0.1:8081' },
});
