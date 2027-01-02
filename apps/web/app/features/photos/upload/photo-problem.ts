import type { Resources } from '@samepins/i18n';
import { ApiProblem } from '~/lib/api';
import { describeError, type ErrorDescription } from '~/lib/errors';

/** A key of the `photos` namespace, under `problems`. */
type Reason = keyof Resources['photos']['problems'];

/** Something about one photo that isn't an answer of the API. */
export class PhotoProblem extends Error {
  readonly reason: Reason;

  constructor(reason: Reason) {
    super(reason);
    this.name = 'PhotoProblem';
    this.reason = reason;
  }
}

/** What the person reads, and whether trying the same file again can help. */
export type UploadProblem = { canRetry: boolean } & (
  { reason: Reason } | { description: ErrorDescription }
);

/** The file itself is the problem. */
const HOPELESS: readonly Reason[] = ['not_a_photo', 'too_big', 'conversion', 'rejected'];

export function describeUploadError(error: unknown): UploadProblem {
  if (error instanceof PhotoProblem) {
    return { reason: error.reason, canRetry: !HOPELESS.includes(error.reason) };
  }

  if (error instanceof ApiProblem) return { description: describeError(error), canRetry: true };

  return { reason: 'sending', canRetry: true };
}
