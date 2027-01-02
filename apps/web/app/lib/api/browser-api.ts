import { createApiClient } from './api-client';
import { checkAnswer } from './check-answer';

/** The API as the browser reaches it: same site, `/api/*` through CloudFront (Vite's proxy in dev). */
export const browserApi = createApiClient({ baseUrl: '', checkAnswer });
