import { setupServer } from 'msw/node';

/** The fake API for tests: each test adds its handlers with `server.use(...)`. */
export const server = setupServer();
