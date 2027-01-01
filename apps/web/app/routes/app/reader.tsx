import { loadResources } from '@samepins/i18n';
import { ReaderPage } from '~/features/reader';
import { languageFromParam, useResources } from '~/lib/i18n';
import { mapStyleOnPage } from '~/lib/map-style-on-page';
import type { Route } from './+types/reader';

/** The texts only: the guide is asked by the buyer's browser, and never in the page itself. */
export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return { i18n: await loadResources(language, ['library', 'itinerary', 'map']) };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.i18n.library.reader.title} · Samepins` },
    { name: 'robots', content: 'noindex' },
  ];
}

/** Only drawn in a browser, once it is known who is signed in (signed-in-layout.tsx). */
export default function ReaderRoute({ loaderData, params }: Route.ComponentProps) {
  useResources(loaderData.i18n);

  return <ReaderPage code={params.code} mapStyleUrl={mapStyleOnPage()} />;
}
