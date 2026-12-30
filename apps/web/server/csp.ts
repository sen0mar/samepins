/** The bot check of the sign-in page: its script, and the frame it runs in. */
const TURNSTILE = 'https://challenges.cloudflare.com';

/**
 * The Content-Security-Policy the web pod sends (docs/frontend/platform.md "Security in the
 * browser"). Inline scripts (React Router's hydration data, the theme script) run only with
 * this response's nonce, and the browser may send errors to Sentry (`errorsTo`, its DSN). Turnstile
 * is allowed on every page, because a visitor reaches the sign-in page without loading a new
 * document. The S3 upload host joins when it arrives.
 */
export function contentSecurityPolicy(nonce: string, errorsTo?: string): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", `'nonce-${nonce}'`, TURNSTILE],
    'frame-src': [TURNSTILE],
    'style-src': ["'self'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(errorsTo ? [new URL(errorsTo).origin] : [])],
    'worker-src': ['blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(' ')}`)
    .join('; ');
}
