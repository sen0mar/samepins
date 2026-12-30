import { loadResources } from '@samepins/i18n';
import { data } from 'react-router';
import { isPublicLegalKind, legalTextQuery, LegalTextPage } from '~/features/legal';
import { ApiProblem, browserApi, type ApiClient } from '~/lib/api';
import { languageFromParam, useResources } from '~/lib/i18n';
import { browserQueryClient } from '~/lib/query-client';
import { serverApi } from '~/lib/server/api.server';
import type { Route } from './+types/legal';

type Query = ReturnType<typeof legalTextQuery>;

async function loadText(
  { lang, kind }: Route.LoaderArgs['params'],
  api: ApiClient,
  run: (query: Query) => ReturnType<Query['queryFn']>,
) {
  const language = languageFromParam(lang) ?? 'en';
  if (!isPublicLegalKind(kind)) throw data('Not found', { status: 404 });

  const [text, i18n] = await Promise.all([
    run(legalTextQuery(api, kind, language)).catch((error: unknown) => {
      const isMissing = error instanceof ApiProblem && error.status === 404;
      throw isMissing ? data('Not found', { status: 404 }) : error;
    }),
    loadResources(language, ['legal']),
  ]);

  return { kind, text, i18n };
}

export const loader = ({ params }: Route.LoaderArgs) =>
  loadText(params, serverApi(), (query) => query.queryFn());

export const clientLoader = ({ params }: Route.ClientLoaderArgs) =>
  loadText(params, browserApi, (query) => browserQueryClient.query(query));

export function headers() {
  return { 'Cache-Control': 's-maxage=86400' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData.i18n.legal.titles[loaderData.kind]} · Samepins` }];
}

export default function Legal({ loaderData }: Route.ComponentProps) {
  useResources(loaderData.i18n);

  return <LegalTextPage kind={loaderData.kind} text={loaderData.text} />;
}
