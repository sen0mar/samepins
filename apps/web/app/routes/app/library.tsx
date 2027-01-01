import { loadResources } from '@samepins/i18n';
import { LibraryPage } from '~/features/reader';
import { languageFromParam, useResources } from '~/lib/i18n';
import type { Route } from './+types/library';

/** The texts only: what someone bought is asked by their browser, and never in the page itself. */
export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return { i18n: await loadResources(language, ['library', 'itinerary']) };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.i18n.library.title} · Samepins` },
    { name: 'robots', content: 'noindex' },
  ];
}

export default function Library({ loaderData }: Route.ComponentProps) {
  useResources(loaderData.i18n);

  return (
    <div className="mx-auto max-w-page">
      <LibraryPage />
    </div>
  );
}
