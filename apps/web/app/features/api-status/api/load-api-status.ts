import { getHealth } from '@samepins/shared';
import type { ApiClient } from '~/lib/api';
import type { ErrorDescription } from '~/lib/errors';

/** Up, or down with the translated reason (and the request id when the API sent one). */
export type ApiHealth = { status: 'up' } | { status: 'down'; error: ErrorDescription };

/** Asks `/api/health`; any failure (problem response or unreachable) means "down". */
export function loadApiStatus(api: ApiClient): Promise<ApiHealth> {
  return Promise.reject(new Error(`not implemented: ${getHealth.path} ${String(api.length)}`));
}

/** The browser's query definition: always asks again, never shows a stale status. */
export function apiStatusQuery(api: ApiClient) {
  return { queryKey: ['api-status'], queryFn: () => loadApiStatus(api), staleTime: 0 } as const;
}
