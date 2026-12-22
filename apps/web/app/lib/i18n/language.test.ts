import { describe, expect, it } from 'vitest';
import { languageFromParam } from './language';

describe('languageFromParam', () => {
  it('is English without a prefix', () => {
    expect(languageFromParam(undefined)).toBe('en');
  });

  it.each(['es', 'it', 'fr'] as const)('reads /%s', (language) => {
    expect(languageFromParam(language)).toBe(language);
  });

  it.each(['en', 'de', 'ES', 'guides'])('refuses /%s', (param) => {
    expect(languageFromParam(param)).toBeNull();
  });
});
