export interface OtherAddresses {
  /** Where the browser may send errors: Sentry's DSN. */
  errorsTo?: string | undefined;
  /** The map of another service, while the emergency switch is on. */
  mapStyleUrl?: string | undefined;
  /** The bucket that the browser sends photos to. */
  photosTo?: string | undefined;
}

/** The bot check of the sign-in page: its script, and the frame it runs in. */
const TURNSTILE = 'https://challenges.cloudflare.com';

/**
 * The Content-Security-Policy the web pod sends (docs/frontend/platform.md "Security in the
 * browser"). Inline scripts (React Router's hydration data, the theme script) run only with
 * this response's nonce. Turnstile and the map are allowed on every page, because a visitor reaches
 * the sign-in page or a map without loading a new document. The same goes for sending photos. MapLibre's worker
 * is a file of ours; the one that reads iPhone photos comes from a `blob:`.
 */
export function contentSecurityPolicy(
  nonce: string,
  { errorsTo, mapStyleUrl, photosTo }: OtherAddresses = {},
): string {
  const others = [errorsTo, mapStyleUrl, photosTo].flatMap((url) =>
    url ? [new URL(url).origin] : [],
  );

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, TURNSTILE],
    'frame-src': [TURNSTILE],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...others],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}
