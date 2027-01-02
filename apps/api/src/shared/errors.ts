import type { ErrorTracker } from '@samepins/error-tracking/server';
import type { ErrorCode, Problem } from '@samepins/shared';
import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';

/** An error the client may see: its status, stable code and a short detail. */
export class AppError extends Error {
  // eslint-disable-next-line soft/max-params -- The fourth is JavaScript's own, for the log only.
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

/** Over a rate limit. Sent with a `Retry-After` header. */
export class TooManyAttempts extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super(429, 'TOO_MANY_ATTEMPTS', `Try again in ${String(retryAfterSeconds)} seconds`);
  }
}

const TITLES: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'The request is not valid',
  NOT_FOUND: 'Not found',
  GUIDE_GONE: 'This guide is no longer available',
  PAYLOAD_TOO_LARGE: 'The request body is too large',
  UNSUPPORTED_MEDIA_TYPE: 'The body must be JSON',
  WRONG_ORIGIN: 'The request does not come from our site',
  TOO_MANY_ATTEMPTS: 'Too many attempts',
  CAPTCHA_FAILED: 'The bot check failed',
  CONSENT_REQUIRED: 'The Terms and the minimum age must be accepted first',
  PASSWORD_COMPROMISED: 'This password has been leaked',
  PASSWORD_CHECK_UNAVAILABLE: 'Passwords cannot be checked right now',
  INVALID_CREDENTIALS: 'Email or password is wrong',
  EMAIL_NOT_VERIFIED: 'The email is not confirmed yet',
  INVALID_CODE: 'The code is wrong or has expired',
  INVALID_RESET_LINK: 'The link has expired or was used',
  WRONG_PASSWORD: 'The current password is wrong',
  UNAUTHENTICATED: 'Not signed in',
  PROFILE_INCOMPLETE: 'The account is not finished',
  ACCOUNT_SUSPENDED: 'This account is suspended',
  BIRTH_DATE_SET: 'The birth date is already set',
  AGE_REQUIRED: 'Only for people of 18 or older',
  BUSINESS_NOT_AVAILABLE: 'Businesses cannot sell yet',
  AGREEMENT_CHANGED: 'There is a newer agreement to accept',
  CANNOT_BUY: 'You cannot buy this guide',
  WAIVER_CHANGED: 'There is a newer text to accept',
  PAYMENT_IN_PROGRESS: 'A payment for this guide is being confirmed',
  PHOTO_LIMIT_REACHED: 'No more photos for this account',
  PHOTO_IN_USE: 'A guide or a trip uses this photo',
  PHOTO_NOT_USABLE: 'A photo is not there, or not ready',
  NO_DRAFT: 'The guide has no draft',
  DRAFT_CHANGED: 'The guide was changed somewhere else',
  GUIDE_FULL: 'The guide is full',
  ADULT_STOP_IN_PREVIEW: 'An 18+ place cannot be a preview stop',
  SERVICE_UNAVAILABLE: 'The service is unavailable',
  INTERNAL: 'Something went wrong',
};

/** Any route nobody matched. */
export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`));
};

export interface ProblemHandlerDeps {
  logger: Logger;
  /** Tells Sentry about an error nobody expected. */
  reportError?: ErrorTracker['report'] | undefined;
}

/**
 * The single error handler: every error leaves as RFC 9457 problem+json with a stable `code`
 * and the request id. Unexpected errors are logged and never show their details.
 */
export function problemHandler({ logger, reportError }: ProblemHandlerDeps): ErrorRequestHandler {
  // eslint-disable-next-line soft/max-params -- Express spots an error handler by its 4 parameters.
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }

    const requestId = typeof req.id === 'string' ? req.id : undefined;
    const problem = { ...toProblem(error), ...(requestId && { requestId }) };

    if (problem.status >= 500) logger.error({ err: error, requestId }, problem.title);
    if (problem.code === 'INTERNAL') {
      reportError?.(error, { route: routeOf(req), ...(requestId && { requestId }) });
    }

    if (error instanceof TooManyAttempts) {
      res.setHeader('Retry-After', String(error.retryAfterSeconds));
    }

    res.status(problem.status).type('application/problem+json').json(problem);
  };
}

/** As the code names it, e.g. `GET /guides/:code`. */
function routeOf(req: Request): string {
  const { path = 'unknown' } = (req.route ?? {}) as { path?: string };

  return `${req.method} ${path}`;
}

function toProblem(error: unknown): Problem {
  if (error instanceof AppError) return problem(error.status, error.code, error.message);

  if (error instanceof ZodError) {
    const errors = error.issues.map((issue) => ({ path: issue.path.join('.'), code: issue.code }));

    return { ...problem(400, 'VALIDATION_FAILED'), errors };
  }

  const status = refusedStatus(error);
  if (status === 413) return problem(status, 'PAYLOAD_TOO_LARGE');
  if (status) return problem(status, 'VALIDATION_FAILED');

  return problem(500, 'INTERNAL');
}

function problem(status: number, code: ErrorCode, detail?: string): Problem {
  return { type: 'about:blank', title: TITLES[code], status, code, ...(detail ? { detail } : {}) };
}

/**
 * The status Express gives a request it can't read: a body, an alphabet, an address. That is the
 * sender's mistake. Another service that refuses us uses other names (`statusCode`): that is ours.
 */
function refusedStatus(error: unknown): number | undefined {
  if (!(error instanceof Error) || !('status' in error)) return undefined;

  const { status } = error;
  const isRefusal = ('expose' in error && error.expose === true) || error instanceof URIError;

  return isRefusal && typeof status === 'number' && status < 500 ? status : undefined;
}
