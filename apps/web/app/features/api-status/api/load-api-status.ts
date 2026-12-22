import { getHealth } from '@samepins/shared';
import { ApiProblem, type ApiClient } from '~/lib/api';
import { describeProblem, type ErrorDescription } from '~/lib/errors';

/** Up, or down with the translated reason (and the request id when the API sent one). */
export type ApiHealth = { status: 'up' } | { status: 'down'; error: ErrorDescription };

/** Asks `/api/health`; any failure (problem response or unreachable) means "down". */
export async function loadApiStatus(api: ApiClient): Promise<ApiHealth> {
  try {
    await api(getHealth);

    return { status: 'up' };
  } catch (error) {
    // Anything else (an answer that breaks the contract) counts as a server error.
    const problem = error instanceof ApiProblem ? error : new ApiProblem(500);

    return { status: 'down', error: describeProblem(problem) };
  }
}

/** The browser's query definition: always asks again, never shows a stale status. */
export function apiStatusQuery(api: ApiClient) {
  return { queryKey: ['api-status'], queryFn: () => loadApiStatus(api), staleTime: 0 } as const;
}
