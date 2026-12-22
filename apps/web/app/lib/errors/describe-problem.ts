import type { ErrorCode } from '@samepins/shared';
import type { ApiProblem } from '~/lib/api';

/** What the UI offers after an error (docs/frontend/architecture.md "Errors"). */
type ErrorAction = 'retry' | 'fix-fields' | 'none';

/** A key of the `errors` namespace in packages/i18n. */
type ErrorMessageKey = `codes.${ErrorCode}` | `fallback.${'client' | 'server' | 'network'}`;

export interface ErrorDescription {
  messageKey: ErrorMessageKey;
  action: ErrorAction;
  /** Shown as "ref abc123" so support can find the logs. */
  requestId: string | undefined;
}

/** Turns an API failure into a translated message and an action; unknown codes fall back by status. */
export function describeProblem(problem: ApiProblem): ErrorDescription {
  throw new Error(`not implemented: ${problem.message}`);
}
