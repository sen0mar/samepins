import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from '@samepins/shared';

/**
 * The page language from the optional `:lang` URL segment: none → English, `es|it|fr` → that
 * language, anything else (including `en`, which has no prefix) → null, a 404.
 */
export function languageFromParam(param: string | undefined): Language | null {
  if (param === undefined) return DEFAULT_LANGUAGE;

  const language = LANGUAGES.find((one) => one === param);

  return language && language !== DEFAULT_LANGUAGE ? language : null;
}
