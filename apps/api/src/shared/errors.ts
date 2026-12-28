import type { ErrorTracker } from '@samepins/error-tracking/server';
import type { ErrorCode, Problem } from '@samepins/shared';
import type { ErrorRequestHandler, Request, RequestHandler } from 'express';
import type { Logger } from 'pino';
import { ZodError } from 'zod';

/** An error the client may see: its status, stable code and a short detail. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

const TITLES: Record<ErrorCode, string> = {
  VALIDATION_FAILED: 'The request is not valid',
  NOT_FOUND: 'Not found',
  PAYLOAD_TOO_LARGE: 'The request body is too large',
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

  if (isBodyParserError(error, 'entity.parse.failed')) return problem(400, 'VALIDATION_FAILED');
  if (isBodyParserError(error, 'entity.too.large')) return problem(413, 'PAYLOAD_TOO_LARGE');

  return problem(500, 'INTERNAL');
}

function problem(status: number, code: ErrorCode, detail?: string): Problem {
  return { type: 'about:blank', title: TITLES[code], status, code, ...(detail ? { detail } : {}) };
}

function isBodyParserError(error: unknown, type: string): boolean {
  return typeof error === 'object' && error !== null && 'type' in error && error.type === type;
}
