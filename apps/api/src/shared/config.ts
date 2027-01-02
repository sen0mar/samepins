import { VAT_SCHEMES } from '@samepins/shared';
import { z } from 'zod';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

/** A `postgres://` or `postgresql://` connection URL. */
export const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

const secret = z.string().min(32);

// Settings from the environment (docs/backend/cross-cutting.md "Config and secrets").
// Secrets arrive as env vars from SSM in the cluster and from the root .env in local dev.
const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).default(3000),
  OPS_PORT: z.coerce.number().int().min(0).default(9464),
  DATABASE_URL: postgresUrl,
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  /** Where our pages are: cookies, and requests that change something, belong to it. */
  SITE_URL: z.url({ protocol: /^https?$/ }),
  /** Signs the session and consent cookies: a new one signs everybody out. */
  BETTER_AUTH_SECRET: secret,
  /** Turns emails and addresses into unreadable keys of the rate limits. */
  IP_HMAC_KEY: secret,
  TURNSTILE_SECRET: z.string().min(1),
  /** What ordinary accounts sell and buy with: `live` only from the launch on. */
  STRIPE_MODE: z.enum(['test', 'live']).default('test'),
  /** How we stand with VAT (docs/payments-legal/money.md): exempt until we earn too much. */
  VAT_SCHEME: z.enum(VAT_SCHEMES).default('franchise_en_base'),
  // Optional on purpose: without them selling answers 503 and the rest of the app works.
  STRIPE_TEST_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET_TEST: z.string().optional(),
  STRIPE_LIVE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET_LIVE: z.string().optional(),
  /**
   * Signs the links to photos: the private key, and what CloudFront calls its public half. Both or
   * neither: a laptop has none.
   */
  CLOUDFRONT_PRIVATE_KEY: z.string().optional(),
  CLOUDFRONT_KEY_PAIR_ID: z.string().optional(),
  /**
   * Where photos are sent, and the queue that says they are cleaned. Without them sending a photo
   * answers 503 and the rest of the app works.
   */
  PHOTOS_BUCKET: z.string().min(1).optional(),
  PHOTO_QUEUE_URL: z.url().optional(),
  /** Only on a laptop: the address of MinIO, which plays S3, and its login. */
  S3_ENDPOINT: z.url().optional(),
  MINIO_ROOT_USER: z.string().min(1).optional(),
  MINIO_ROOT_PASSWORD: z.string().min(1).optional(),
  /** Where everyone is on a laptop, which has no CloudFront to say so, e.g. `FR`. */
  DEV_VIEWER_COUNTRY: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  /** How long readiness fails before the server closes, so Traefik stops sending traffic. */
  SHUTDOWN_DELAY_MS: z.coerce.number().int().min(0).default(5000),
});

export type Config = z.infer<typeof configSchema>;

export type Env = Record<string, string | undefined>;

/** Parses the environment once at startup; throws a readable error (never the values) if wrong. */
export function loadConfig(env: Env): Config {
  return parseEnv(configSchema, env);
}

/** Parses `env` with `schema`; the error names each wrong setting, never its value. */
export function parseEnv<Schema extends z.ZodType>(schema: Schema, env: Env): z.infer<Schema> {
  const result = schema.safeParse(env);

  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }

  return result.data;
}
