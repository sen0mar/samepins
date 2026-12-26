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

/** What CloudFront may hold for one page: also with a filter, as data, and translated. */
function addressesOf(path: string): string[] {
  const translated = LANGUAGES.filter((language) => language !== DEFAULT_LANGUAGE).map(
    (language) => `/${language}${path === '/' ? '' : path}`,
  );
  const data = path === '/' ? '/_.data' : `${path}.data`;

  return [path, data, `${path}?sort=price`, ...translated];
}

const isCleared = (path: string) =>
  CACHED_PAGE_PATHS.some((cleared) =>
    cleared.endsWith('*') ? path.startsWith(cleared.slice(0, -1)) : path === cleared,
  );

describe('pages cleared from CloudFront after a release', () => {
  it.each(englishPaths(routes))('%s is one of them, in every form and language', (path) => {
    for (const address of addressesOf(path)) expect(address).toSatisfy(isCleared);
  });

  it('never clears the files that stay valid for a year', () => {
    for (const path of ['/assets/app.js', '/photos/x.webp', '/tiles/1/2/3.mvt'])
      expect(isCleared(path)).toBe(false);
  });
});
