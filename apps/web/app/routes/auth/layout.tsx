import { Outlet } from 'react-router';
import { SiteFooter } from '~/components/layout/site-footer';
import { SiteHeader } from '~/components/layout/site-header';
import { checkLanguage } from '~/lib/i18n';

export const loader = checkLanguage;
export const clientLoader = checkLanguage;

/** The sign-in layout: one centred card, nothing that leads away from it but the site's name. */
export default function AuthLayout() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-md px-4 py-10">
        <Outlet />
      </main>
      <SiteFooter />
    </>
  );
}
