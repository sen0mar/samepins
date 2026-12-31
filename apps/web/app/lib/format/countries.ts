import type { Language } from '@samepins/shared';

/** Countries by name, in the order of the language of the page. */
export function countriesIn<Code extends string>(codes: readonly Code[], language: Language) {
  const names = new Intl.DisplayNames(language, { type: 'region' });

  return codes
    .map((code) => ({ code, name: names.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name, language));
}
