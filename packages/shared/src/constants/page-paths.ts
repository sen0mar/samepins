import { DEFAULT_LANGUAGE, LANGUAGES } from './languages';

/**
 * English pages, which have no prefix: one entry per group of addresses, `*` for "and everything
 * after". A new public route needs one here (apps/web/app/routes.test.ts fails without it). Home
 * has three: the page, the page with a results filter, and its data for React Router.
 */
const ENGLISH_PAGE_PATHS = [
  '/',
  '/?*',
  '/_.data',
  '/legal/*',
  '/g/*',
  '/sign-in*',
  '/reset-password*',
  '/account*',
  '/sell*',
  '/library*',
];

/**
 * Every page CloudFront may hold, cleared after each release (docs/infra/ci-cd.md "Deploy order").
 * AWS gives 1,000 paths a month for free, a `*` counts as one. Never `/*`: the photos, the map and
 * the JS and CSS would go too.
 */
export const CACHED_PAGE_PATHS: readonly string[] = [
  ...ENGLISH_PAGE_PATHS,
  ...LANGUAGES.filter((language) => language !== DEFAULT_LANGUAGE).map(
    (language) => `/${language}*`,
  ),
];
