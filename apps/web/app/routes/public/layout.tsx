import { data, Outlet } from 'react-router';
import { SiteHeader } from '~/components/layout/site-header';
import { languageFromParam } from '~/lib/i18n';
import type { Route } from './+types/layout';

/** An unknown language prefix (`/de`, `/en`) is a 404, never another language's page. */
function checkLanguage({ params }: Route.LoaderArgs | Route.ClientLoaderArgs): null {
  if (!languageFromParam(params.lang)) throw data('Not found', { status: 404 });

  return null;
}

export const loader = checkLanguage;
export const clientLoader = checkLanguage;

/** The public layout: header and main content (footer arrives with the legal pages). */
export default function PublicLayout() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-page px-4 py-10 sm:px-5">
        <Outlet />
      </main>
    </>
  );
}
