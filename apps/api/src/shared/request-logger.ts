import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Logger, SerializedError } from 'pino';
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
    // Only what is safe to keep: no headers, bodies, query strings or IP addresses.
    serializers: {
      req: (req: { id: string; method: string }) => ({ id: req.id, method: req.method }),
      // pino-http would put its own over our logger's. It hands over the error it already read.
      err: (error?: SerializedError) => serializeError(error?.raw ?? error),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
    customProps: (req: IncomingMessage & { route?: { path?: string } }) => ({
      route: req.route?.path,
    }),
  });
}

function headerValue(value: string | string[] | undefined): string | undefined {
  const first = Array.isArray(value) ? value[0] : value;

  return first?.trim() ? first.trim() : undefined;
}
