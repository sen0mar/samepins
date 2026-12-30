import type { Resources } from '@samepins/i18n';
import { ERROR_CODES, type ErrorCode } from '@samepins/shared';
import { ApiProblem } from '~/lib/api';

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

/** Every code, typed as a key of the English messages: a code without one fails the type check. */
const CODES_WITH_MESSAGES: readonly (keyof Resources['errors']['codes'])[] = ERROR_CODES;

/** What to offer per code; codes not listed offer nothing. */
const ACTIONS: Partial<Record<ErrorCode, ErrorAction>> = {
  VALIDATION_FAILED: 'fix-fields',
  SERVICE_UNAVAILABLE: 'retry',
  INTERNAL: 'retry',
};

function byStatus(status: number): Pick<ErrorDescription, 'messageKey' | 'action'> {
  if (status === 0) return { messageKey: 'fallback.network', action: 'retry' };
  if (status < 500) return { messageKey: 'fallback.client', action: 'none' };

  return { messageKey: 'fallback.server', action: 'retry' };
}

/**
 * Turns an API failure into a translated message and an action. A code this build doesn't
 * know (a newer API) falls back to a message by status.
 */
export function describeProblem({ code, status, requestId }: ApiProblem): ErrorDescription {
  if (!code || !CODES_WITH_MESSAGES.includes(code)) return { ...byStatus(status), requestId };

  return { messageKey: `codes.${code}`, action: ACTIONS[code] ?? 'none', requestId };
}

/** The same for whatever a call threw: anything but an API failure is a mistake of ours. */
export function describeError(error: unknown): ErrorDescription {
  return describeProblem(error instanceof ApiProblem ? error : new ApiProblem(500));
}
