import { pino, type DestinationStream, type Logger, type LoggerOptions } from 'pino';
import type { LogLevel } from './config';
import { withoutValues } from './without-values';

// Never logged (docs/backend/cross-cutting.md "Logging"): credentials, Stripe signatures and
// emails. Bodies and raw IPs are left out by the request serializers in request-logger.ts, and the
// values of database queries by `withoutValues`: log an error as `err`, never under another name.
const REDACTED = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["stripe-signature"]',
  'res.headers["set-cookie"]',
  'email',
  '*.email',
];

/** JSON logs with level names, e.g. `{"level":"info","msg":"…"}`. */
export function createLogger(level: LogLevel, destination?: DestinationStream): Logger {
  const options: LoggerOptions = {
    level,
    base: null,
    formatters: { level: (label: string) => ({ level: label }) },
    redact: { paths: REDACTED, censor: '[redacted]' },
    serializers: { err: serializeError },
    hooks: {
      // Before pino reads the error: a line without a message gets the error's.
      logMethod(args, method) {
        method.apply(this, args.map(cleanArgument) as typeof args);
      },
    },
  };

  return destination ? pino(options, destination) : pino(options);
}

/** An error as it may be logged. For `err` in every logger, also one that pino-http makes. */
export function serializeError(error: unknown): unknown {
  return pino.stdSerializers.err(withoutValues(error) as Error);
}

/** pino takes an error alone, as `err` among other fields, or to fill in a text. */
function cleanArgument(logged: unknown): unknown {
  if (logged instanceof Error || typeof logged === 'string') return withoutValues(logged);
  if (typeof logged !== 'object' || logged === null || !('err' in logged)) return logged;

  return { ...logged, err: withoutValues(logged.err) };
}
