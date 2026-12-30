import { localizedPath } from '~/lib/i18n';

export interface SignInPathOptions {
  /** The page to go to afterwards. The sign-in page checks that it is ours. */
  redirect?: string | null;
  /** Opens with "Forgot your password?". */
  forgot?: boolean;
}

/** The address of the sign-in page. */
export function signInPath(
  language: string,
  { redirect, forgot = false }: SignInPathOptions = {},
): string {
  const search = new URLSearchParams({
    ...(redirect && { redirect }),
    ...(forgot && { forgot: '1' }),
  }).toString();
  const path = localizedPath(language, '/sign-in');

  return search ? `${path}?${search}` : path;
}
