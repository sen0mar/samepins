import { z } from 'zod';

/** In `pnpm dev`, the API from `pnpm dev` on the same laptop. */
export const DEV_API_URL = 'http://127.0.0.1:3000';

const DEV_SITE_URL = 'http://localhost:5173';

// Settings of the web pod (docs/backend/cross-cutting.md "Config and secrets"): it holds no
// secrets. `.server.ts` keeps this file out of the browser bundle.
const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).default(4173),
  /** Where our pages are, as visitors see them, e.g. `https://samepins.com`. */
  SITE_URL: z.url({ protocol: /^https?$/ }).optional(),
  /** The API as the server reaches it (the in-cluster service in prod). */
  API_INTERNAL_URL: z.url({ protocol: /^https?$/ }).optional(),
  /** The public half of the bot check (docs/backend/auth.md "Turnstile"). */
  TURNSTILE_SITE_KEY: z.string().min(1).optional(),
  /** The emergency switch of the map (docs/frontend/platform.md "Maps"): another service's style. */
  MAP_STYLE_URL: z.url({ protocol: /^https$/ }).optional(),
  /** Where browsers send photos: our bucket at S3. Without it they can't. */
  PHOTO_UPLOAD_URL: z.url({ protocol: /^https?$/ }).optional(),
});

export type WebConfig = z.infer<typeof configSchema> & {
  SITE_URL: string;
  API_INTERNAL_URL: string;
  TURNSTILE_SITE_KEY: string;
};

/** Cloudflare's public test key: always lets the visitor through. */
const TEST_SITE_KEY = '1x00000000000000000000AA';

/** Parses the environment; production must name the API, development defaults to the laptop's. */
export function loadWebConfig(env: Record<string, string | undefined>): WebConfig {
  const result = configSchema.safeParse(env);

  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }

  const config = result.data;

  for (const name of ['SITE_URL', 'API_INTERNAL_URL', 'TURNSTILE_SITE_KEY'] as const) {
    if (!config[name] && config.NODE_ENV === 'production') {
      throw new Error(`Invalid configuration: ${name} is required in production`);
    }
  }

  return {
    ...config,
    SITE_URL: config.SITE_URL ?? DEV_SITE_URL,
    API_INTERNAL_URL: config.API_INTERNAL_URL ?? DEV_API_URL,
    TURNSTILE_SITE_KEY: config.TURNSTILE_SITE_KEY ?? TEST_SITE_KEY,
  };
}

let current: WebConfig | undefined;

/** This process's settings, read once. */
export const serverConfig = (): WebConfig => (current ??= loadWebConfig(process.env));
