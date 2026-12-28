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
    serializers: {
      err: (error: unknown) => pino.stdSerializers.err(withoutValues(error) as Error),
    },
    hooks: {
      // Before pino reads the error: a line without a message gets the error's, and pino-http
      // replaces the serializer above with its own.
      logMethod([first, ...rest], method) {
        method.apply(this, [cleanError(first), ...rest]);
      },
    },
  };

  return destination ? pino(options, destination) : pino(options);
}

/** pino takes an error alone, or as `err` among other fields. */
function cleanError(logged: unknown): unknown {
  if (logged instanceof Error) return withoutValues(logged);
  if (typeof logged !== 'object' || logged === null || !('err' in logged)) return logged;

  return { ...logged, err: withoutValues(logged.err) };
}
