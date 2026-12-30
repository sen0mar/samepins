import type { ErrorCode } from '@samepins/shared';
import { HttpResponse } from 'msw';

/** An answer of the fake API that says no. */
export const problem = (status: number, code: ErrorCode) =>
  HttpResponse.json(
    { type: 'about:blank', title: code, status, code, requestId: 'req-1' },
    { status },
  );

export const ME = {
  id: '0198c0de-0000-7000-8000-000000000001',
  email: 'ana@example.com',
  handle: 'ana',
  displayName: 'Ana',
  locale: 'en',
  role: 'user',
  isDemo: false,
  isAdult: true,
} as const;
