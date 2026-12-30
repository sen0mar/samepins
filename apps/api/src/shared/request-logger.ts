import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Logger } from 'pino';
import { pinoHttp } from 'pino-http';
import { v7 as uuidv7 } from 'uuid';
import { serializeError } from './logger';

/**
 * One log line per request with its id, route template, status and duration. The id comes from
 * CloudFront (`X-Amz-Cf-Id`) or is a new UUIDv7, and goes back as `X-Request-Id`
 * (docs/backend/api.md "Conventions").
 */
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (req: IncomingMessage, res: ServerResponse) => {
      const id = headerValue(req.headers['x-amz-cf-id']) ?? uuidv7();
      res.setHeader('X-Request-Id', id);

      return id;
    },
    // Only what is safe to keep: no headers, bodies, query strings or IP addresses. Ours alone: by
    // default pino-http reads the request, the answer and the error with its own first.
    wrapSerializers: false,
    serializers: {
      req: (req: { id: string; method: string }) => ({ id: req.id, method: req.method }),
      // No status when the visitor left before the answer.
      res: (res: ServerResponse) => ({ statusCode: res.headersSent ? res.statusCode : null }),
      err: serializeError,
    },
    customProps: (
      req: IncomingMessage & { route?: { path?: string } },
      res: ServerResponse & { locals?: { user?: { id: string } } },
    ) => ({
      route: req.route?.path,
      userId: res.locals?.user?.id,
    }),
  });
}

function headerValue(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;

  return first?.trim() ? first.trim() : undefined;
}
