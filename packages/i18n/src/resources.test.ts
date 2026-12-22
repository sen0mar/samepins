import { LANGUAGES } from '@samepins/shared';
import { describe, expect, it } from 'vitest';
import { loadResources, NAMESPACES } from './resources';

/** Every key path of a nested text object, e.g. `codes.NOT_FOUND`. */
function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];

  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

function valuesOf(value: unknown): unknown[] {
  if (typeof value !== 'object' || value === null) return [value];

  return Object.values(value).flatMap(valuesOf);
}

describe('loadResources', () => {
  it('returns only the namespaces asked for', async () => {
    const resources = await loadResources('es', ['common']);

    expect(Object.keys(resources)).toEqual(['common']);
  });

  it('returns the text of the language asked for', async () => {
    const [en, fr] = await Promise.all([
      loadResources('en', ['common']),
      loadResources('fr', ['common']),
    ]);

    expect(fr.common).not.toEqual(en.common);
  });
});

describe('locale files', () => {
  it.each(LANGUAGES)('%s has exactly the keys of English', async (language) => {
    const [source, translated] = await Promise.all([
      loadResources('en', NAMESPACES),
      loadResources(language, NAMESPACES),
    ]);

    for (const namespace of NAMESPACES) {
      expect(keysOf(translated[namespace]).sort(), namespace).toEqual(
        keysOf(source[namespace]).sort(),
      );
    }
  });

  it.each(LANGUAGES)('%s has no empty text', async (language) => {
    const resources = await loadResources(language, NAMESPACES);

    for (const value of valuesOf(resources)) {
      expect(value).toEqual(expect.stringMatching(/\S/));
    }
  });
});
