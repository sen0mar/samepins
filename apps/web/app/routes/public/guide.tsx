import { loadResources } from '@samepins/i18n';
import type { GuidePreview, Language } from '@samepins/shared';
import { data, redirect } from 'react-router';
import { ErrorMessage } from '~/components/layout/error-page';
import { guidePreviewQuery, GuidePreviewPage } from '~/features/guide-preview';
import { ApiProblem, browserApi } from '~/lib/api';
import { formatMoney } from '~/lib/format';
import { languageFromParam, localizedPath, useResources } from '~/lib/i18n';
import { mapStyleOnPage } from '~/lib/map-style-on-page';
import { browserQueryClient } from '~/lib/query-client';
import { pageMeta } from '~/lib/seo';
import { serverApi } from '~/lib/server/api.server';
import { serverConfig } from '~/lib/server/config.server';
import type { Route } from './+types/guide';

/**
 * docs/frontend/architecture.md "Routes". A signed photo link lives longer than all of it. Only
 * CloudFront keeps these: without `max-age=0`, a browser would keep a 301 or a 410 for good.
 */
const KEEP = {
  'Cache-Control': 'max-age=0, s-maxage=3600, stale-while-revalidate=86400, stale-if-error=259200',
};

/** Never `stale-while-revalidate` here: a browser follows that too, and a title can change back. */
const KEEP_REDIRECT = { 'Cache-Control': 'max-age=0, s-maxage=3600, stale-if-error=259200' };

/** A guide that isn't there now may be a minute later. */
const KEEP_A_MINUTE = { 'Cache-Control': 'max-age=0, s-maxage=60' };

const languageOf = ({ lang }: Route.LoaderArgs['params']): Language =>
  languageFromParam(lang) ?? 'en';

const pathOf = ({ code, slug }: Pick<GuidePreview, 'code' | 'slug'>) =>
  slug ? `/g/${code}/${slug}` : `/g/${code}`;

/** No such guide, or no longer for sale: the page says so, with the same status. */
function refuse(error: unknown): never {
  if (!(error instanceof ApiProblem) || ![400, 404, 410].includes(error.status)) throw error;

  throw data(error.code, { status: error.status === 410 ? 410 : 404, headers: KEEP_A_MINUTE });
}

async function loadGuide(
  { params, request }: Pick<Route.LoaderArgs, 'params' | 'request'>,
  ask: () => Promise<GuidePreview>,
) {
  const language = languageOf(params);
  const [guide, i18n] = await Promise.all([
    ask().catch(refuse),
    loadResources(language, ['preview', 'map']),
  ]);

  if ((params.slug ?? '') !== guide.slug) {
    const { search } = new URL(request.url);
    throw redirect(localizedPath(language, pathOf(guide)) + search, {
      status: 301,
      headers: KEEP_REDIRECT,
    });
  }

  return { guide, i18n, language };
}

export async function loader(args: Route.LoaderArgs) {
  const { SITE_URL: siteUrl, MAP_STYLE_URL: mapStyleUrl } = serverConfig();
  const page = await loadGuide(args, guidePreviewQuery(serverApi(), args.params.code).queryFn);

  return data({ ...page, siteUrl, mapStyleUrl }, { headers: KEEP });
}

/** In the browser: asks the API itself, so navigation never calls the web pod. */
export async function clientLoader(args: Route.ClientLoaderArgs) {
  const page = await loadGuide(args, () =>
    browserQueryClient.query(guidePreviewQuery(browserApi, args.params.code)),
  );

  return { ...page, siteUrl: window.location.origin, mapStyleUrl: mapStyleOnPage() };
}

/** From the loader, so that a page that failed is never kept. */
export const headers = ({ loaderHeaders, errorHeaders }: Route.HeadersArgs) =>
  errorHeaders ?? loaderHeaders;

export function meta({ loaderData }: Route.MetaArgs) {
  // The page shows an error instead.
  if (!loaderData) return [{ title: 'Samepins' }];

  const { guide, language, siteUrl } = loaderData;

  return pageMeta({
    title: `${guide.title} · ${formatMoney(guide.priceCents, 'EUR', language)}`,
    description: guide.summary.slice(0, 160),
    path: pathOf(guide),
    language,
    siteUrl,
    imageUrl: guide.shareImageUrl,
  });
}

export default function Guide({ loaderData }: Route.ComponentProps) {
  useResources(loaderData.i18n);

  return <GuidePreviewPage guide={loaderData.guide} mapStyleUrl={loaderData.mapStyleUrl} />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  return <ErrorMessage error={error} />;
}
