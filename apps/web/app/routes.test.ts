// @vitest-environment node
import { CACHED_PAGE_PATHS, DEFAULT_LANGUAGE, LANGUAGES } from '@samepins/shared';
import type { RouteConfigEntry } from '@react-router/dev/routes';
import { describe, expect, it } from 'vitest';
import routes from './routes';

/** Every English address in the route tree, e.g. `/`, `/g/:code/:slug`. */
function englishPaths(entries: RouteConfigEntry[], parent = ''): string[] {
  return entries.flatMap(({ path = '', index, children = [] }) => {
    const here = path === ':lang?' || !path ? parent : `${parent}/${path}`;

    return [
      ...(index || (path && !children.length) ? [here || '/'] : []),
      ...englishPaths(children, here),
    ];
  });
}

const isCleared = (path: string) =>
  CACHED_PAGE_PATHS.some((cleared) =>
    cleared.endsWith('*') ? path.startsWith(cleared.slice(0, -1)) : path === cleared,
  );

describe('pages cleared from CloudFront after a release', () => {
  it.each(englishPaths(routes))('%s is one of them, in every language', (path) => {
    expect(isCleared(path)).toBe(true);
    for (const language of LANGUAGES.filter((name) => name !== DEFAULT_LANGUAGE)) {
      expect(isCleared(`/${language}${path === '/' ? '' : path}`)).toBe(true);
    }
  });

  it('never clears the files that stay valid for a year', () => {
    for (const path of ['/assets/app.js', '/photos/x.webp', '/tiles/1/2/3.mvt'])
      expect(isCleared(path)).toBe(false);
  });
});
