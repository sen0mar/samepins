import { ERROR_CODES } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import { ApiProblem } from '~/lib/api';
import { describeError, describeProblem } from './describe-problem';

describe('describeProblem', () => {
  it.each(ERROR_CODES)('has a message for %s', (code) => {
    expect(describeProblem(new ApiProblem(400, { code })).messageKey).toBe(`codes.${code}`);
  });

  it('asks to fix the fields on a validation error', () => {
    const problem = new ApiProblem(400, { code: 'VALIDATION_FAILED' });

    expect(describeProblem(problem).action).toBe('fix-fields');
  });

  it('offers a retry when the service is unavailable and keeps the request id', () => {
    const problem = new ApiProblem(503, { code: 'SERVICE_UNAVAILABLE', requestId: 'abc123' });

    expect(describeProblem(problem)).toEqual({
      messageKey: 'codes.SERVICE_UNAVAILABLE',
      action: 'retry',
      requestId: 'abc123',
    });
  });

  it.each([
    [0, 'fallback.network', 'retry'],
    [429, 'fallback.client', 'none'],
    [502, 'fallback.server', 'retry'],
  ] as const)('falls back by status %i without a code', (status, messageKey, action) => {
    expect(describeProblem(new ApiProblem(status))).toMatchObject({ messageKey, action });
  });
});

describe('describeProblem with a code this build does not know', () => {
  it('falls back by status', () => {
    const problem = new ApiProblem(409, { code: 'BRAND_NEW' as never });

    expect(describeProblem(problem).messageKey).toBe('fallback.client');
  });
});

describe('describeError', () => {
  it('describes an API failure, and takes anything else for a mistake of ours', () => {
    expect(describeError(new ApiProblem(0)).messageKey).toBe('fallback.network');
    expect(describeError(new TypeError('x is undefined')).messageKey).toBe('fallback.server');
  });
});
