import { DEFAULT_LANGUAGE, languageSchema, type Language } from '@samepins/shared';

/**
 * The page language from the optional `:lang` URL segment: none → English, `es|it|fr` → that
 * language, anything else (including `en`, which has no prefix) → null, a 404.
 */
export function languageFromParam(param: string | undefined): Language | null {
  if (param === undefined) return DEFAULT_LANGUAGE;

  const language = languageSchema.safeParse(param);

  return language.success && language.data !== DEFAULT_LANGUAGE ? language.data : null;
}
