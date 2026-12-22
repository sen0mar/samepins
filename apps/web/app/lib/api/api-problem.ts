import type { ErrorCode, Problem } from '@samepins/shared';

/** An API call that failed: a problem+json response, or `status: 0` when the API was unreachable. */
export class ApiProblem extends Error {
  readonly status: number;
  readonly code: ErrorCode | undefined;
  readonly requestId: string | undefined;
  readonly errors: NonNullable<Problem['errors']>;

  constructor(status: number, problem?: Partial<Problem>) {
    super(problem?.title ?? (status === 0 ? 'API unreachable' : `HTTP ${String(status)}`));
    this.name = 'ApiProblem';
    this.status = status;
    this.code = problem?.code;
    this.requestId = problem?.requestId;
    this.errors = problem?.errors ?? [];
  }
}
