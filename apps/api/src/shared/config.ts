import { z } from 'zod';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

export type LogLevel = (typeof LOG_LEVELS)[number];

/** A `postgres://` or `postgresql://` connection URL. */
export const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

// Settings from the environment (docs/backend/cross-cutting.md "Config and secrets").
// Secrets arrive as env vars from SSM in the cluster and from the root .env in local dev.
const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).default(3000),
  OPS_PORT: z.coerce.number().int().min(0).default(9464),
  DATABASE_URL: postgresUrl,
  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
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
