import { pino, type DestinationStream, type Logger } from 'pino';
import type { LogLevel } from './config';

// Never logged (docs/backend/cross-cutting.md "Logging"): credentials, Stripe signatures and
// emails. Bodies and raw IPs are left out by the request serializers in request-logger.ts.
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
  const options = {
    level,
    base: null,
    formatters: { level: (label: string) => ({ level: label }) },
    redact: { paths: REDACTED, censor: '[redacted]' },
  };

  return destination ? pino(options, destination) : pino(options);
}
