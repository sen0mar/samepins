import { loadResources } from '@samepins/i18n';
import { SellPage } from '~/features/sellers';
import { languageFromParam, useResources } from '~/lib/i18n';
import type { Route } from './+types/sell';

export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';
  const { sell } = await loadResources(language, ['sell']);

  return { language, i18n: { sell } };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.i18n.sell.title} · Samepins` },
    { name: 'robots', content: 'noindex' },
  ];
}

/** Selling. The seller's dashboard joins with its own step. */
export default function Sell({ loaderData }: Route.ComponentProps) {
  const { language, i18n } = loaderData;
  useResources(i18n);

  return (
    <div className="mx-auto max-w-md">
      <SellPage language={language} />
    </div>
  );
}
