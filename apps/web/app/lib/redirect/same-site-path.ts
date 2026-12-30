// Only its path is used: any address that can't be real will do.
const HERE = 'https://here.invalid';

/**
 * Where to go after signing in, from `?redirect=`: a page of ours, or `fallback`. A link someone
 * else made must never send a person who has just signed in to another site.
 */
export function sameSitePath(wanted: string | null, fallback: string): string {
  if (!wanted?.startsWith('/') || !URL.canParse(wanted, HERE)) return fallback;

  const { origin, pathname, search, hash } = new URL(wanted, HERE);
  const isSignInPage = /^(\/\w\w)?\/sign-in\/?$/.test(pathname);

  // `/x/..//evil.example` is ours to the browser that reads it, but not once it is a path again.
  return origin === HERE && !pathname.startsWith('//') && !isSignInPage
    ? `${pathname}${search}${hash}`
    : fallback;
}
