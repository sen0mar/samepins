/**
 * The Content-Security-Policy the web pod sends (docs/frontend/platform.md "Security in the
 * browser"). Inline scripts (React Router's hydration data, the theme script) run only with
 * this response's nonce. Turnstile, the S3 upload host and Sentry join when they arrive.
 */
export function contentSecurityPolicy(nonce: string): string {
  throw new Error(`not implemented: ${nonce}`);
}
