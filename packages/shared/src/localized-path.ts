import { DEFAULT_LANGUAGE } from './constants/languages';

/** `/sign-in` in the page's language: `/es/sign-in`, and without a prefix in English. */
export function localizedPath(language: string, path: string): string {
  if (language === DEFAULT_LANGUAGE) return path;

  return path === '/' ? `/${language}` : `/${language}${path}`;
}
