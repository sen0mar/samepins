import { createApiClient } from './api-client';

/** The API as the browser reaches it: same site, `/api/*` through CloudFront (Vite's proxy in dev). */
export const browserApi = createApiClient({
  baseUrl: '',
  validateResponses: import.meta.env.DEV || import.meta.env.MODE === 'test',
});
