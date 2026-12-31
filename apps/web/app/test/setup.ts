import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import * as axeMatchers from 'vitest-axe/matchers';
import { addDialogMethods } from './dialog';
import { server } from './msw';

expect.extend(axeMatchers);

// Server tests (`@vitest-environment node`) make real local requests with Supertest: no fake API.
const inBrowser = typeof window !== 'undefined';

if (inBrowser) addDialogMethods();

beforeAll(() => {
  if (inBrowser) server.listen({ onUnhandledFrame: 'error' });
});

afterEach(() => {
  if (!inBrowser) return;

  server.resetHandlers();
  cleanup();
});

afterAll(() => {
  if (inBrowser) server.close();
});
