import { z } from 'zod';

/** In `pnpm dev`, the API from `pnpm dev` on the same laptop. */
export const DEV_API_URL = 'http://127.0.0.1:3000';

// Settings of the web pod (docs/backend/cross-cutting.md "Config and secrets"): it holds no
// secrets. `.server.ts` keeps this file out of the browser bundle.
const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).default(4173),
  /** The API as the server reaches it (the in-cluster service in prod). */
  API_INTERNAL_URL: z.url({ protocol: /^https?$/ }).optional(),
});

export type WebConfig = Omit<z.infer<typeof configSchema>, 'API_INTERNAL_URL'> & {
  API_INTERNAL_URL: string;
};

/** Parses the environment; production must name the API, development defaults to the laptop's. */
export function loadWebConfig(env: Record<string, string | undefined>): WebConfig {
  const result = configSchema.safeParse(env);

  if (!result.success) {
    throw new Error(`Invalid configuration:\n${z.prettifyError(result.error)}`);
  }

  const { API_INTERNAL_URL, ...rest } = result.data;

  if (!API_INTERNAL_URL && rest.NODE_ENV === 'production') {
    throw new Error('Invalid configuration: API_INTERNAL_URL is required in production');
  }

  return { ...rest, API_INTERNAL_URL: API_INTERNAL_URL ?? DEV_API_URL };
}
