import { Outlet } from 'react-router';
import { SiteFooter } from '~/components/layout/site-footer';
import { SiteHeader } from '~/components/layout/site-header';
import { HeaderAccount } from '~/features/account';
import { checkLanguage } from '~/lib/i18n';

export const loader = checkLanguage;
export const clientLoader = checkLanguage;

/** The public layout: header with the visitor's account, main content, footer. */
export default function PublicLayout() {
  return (
    <>
      <SiteHeader>
        <HeaderAccount />
      </SiteHeader>
      <main id="main" className="mx-auto w-full max-w-page px-4 py-10 sm:px-5">
        <Outlet />
      </main>
      <SiteFooter />
    </>
  );
}
