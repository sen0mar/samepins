import { loadResources } from '@samepins/i18n';
import { useTranslation } from 'react-i18next';
import { ApiStatus, apiStatusQuery, loadApiStatus, useCheckAgain } from '~/features/api-status';
import { browserApi } from '~/lib/api';
import { languageFromParam, useResources } from '~/lib/i18n';
import { browserQueryClient } from '~/lib/query-client';
import { serverApi } from '~/lib/server/api.server';
import type { Route } from './+types/home';

const language = (params: Route.LoaderArgs['params']) => languageFromParam(params.lang) ?? 'en';

/** Server render: asks the API inside the cluster. */
export async function loader({ params }: Route.LoaderArgs) {
  const [health, i18n] = await Promise.all([
    loadApiStatus(serverApi()),
    loadResources(language(params), ['status']),
  ]);

  return { health, i18n };
}

/** In the browser: asks `/api/health` itself, so navigation never calls the web pod. */
export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  const [health, i18n] = await Promise.all([
    browserQueryClient.query(apiStatusQuery(browserApi)),
    loadResources(language(params), ['status']),
  ]);

  return { health, i18n };
}

/** Cached by CloudFront like every public page (docs/frontend/architecture.md "Routes"). */
export function headers() {
  return { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600, stale-if-error=86400' };
}

export function meta({ matches }: Route.MetaArgs) {
  const root = matches.find((match) => match.id === 'root')?.loaderData;

  return [
    { title: 'Samepins' },
    ...(root ? [{ name: 'description', content: root.i18n.common.tagline }] : []),
  ];
}

export default function Home({ loaderData }: Route.ComponentProps) {
  useResources(loaderData.i18n);
  const { t } = useTranslation();
  const { checking, checkAgain } = useCheckAgain();

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl sm:text-4xl">{t('tagline')}</h1>
      <ApiStatus health={loaderData.health} checking={checking} onCheckAgain={checkAgain} />
    </div>
  );
}
