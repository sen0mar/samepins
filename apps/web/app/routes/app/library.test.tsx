import { loadResources } from '@samepins/i18n';
import { describe, expect, it } from 'vitest';
import * as library from './library';
import * as reader from './reader';

describe.each([
  ['library', library, 'Your library · Samepins'],
  ['reader', reader, 'Your guide · Samepins'],
] as const)('the %s page', (_name, page, title) => {
  it('is never stored by a cache nor listed by a search engine', async () => {
    const i18n = await loadResources('en', ['library']);
    const tags = page.meta({ loaderData: { i18n } } as never);

    expect(page.headers()['Cache-Control']).toBe('private, no-store');
    expect(tags).toContainEqual({ title });
    expect(tags).toContainEqual({ name: 'robots', content: 'noindex' });
  });

  it('gets nothing but its texts from the server', async () => {
    const data = await page.loader({ params: { code: 'JapanTrip9' } } as never);

    expect(Object.keys(data)).toEqual(['i18n']);
  });
});
