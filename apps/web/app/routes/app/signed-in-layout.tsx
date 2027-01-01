import { useState } from 'react';
import { Navigate, Outlet, redirect, useLocation } from 'react-router';
import { AppNav } from '~/components/layout/app-nav';
import { SiteFooter } from '~/components/layout/site-footer';
import { SiteHeader } from '~/components/layout/site-header';
import { HeaderAccount } from '~/features/account';
import { ApiProblem } from '~/lib/api';
import { checkLanguage, languageFromParam } from '~/lib/i18n';
import { browserQueryClient } from '~/lib/query-client';
import { signInPath } from '~/lib/redirect';
import { forgetSignedIn, meQuery, rememberSignedIn, useHasSignedIn } from '~/lib/session';
import type { Route } from './+types/signed-in-layout';

/** Not signed in, suspended, or an account that was never finished: the sign-in page handles all. */
const NOT_ADMITTED = [401, 403, 409];

export const loader = checkLanguage;

/** Only the browser knows who is signed in, so the server sends these pages without their content. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  checkLanguage({ params });

  try {
    await browserQueryClient.query(meQuery);
  } catch (error) {
    if (!(error instanceof ApiProblem) || !NOT_ADMITTED.includes(error.status)) throw error;

    forgetSignedIn();
    browserQueryClient.clear();
    const { pathname, search } = new URL(request.url);
    throw redirect(signInPath(languageOf(params), { redirect: pathname + search }));
  }

  rememberSignedIn();

  return null;
}

clientLoader.hydrate = true as const;

export function HydrateFallback() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="min-h-svh" />
    </>
  );
}

/** The layout of the pages for signed-in people. Each page says how wide it is. */
export default function AppLayout({ params }: Route.ComponentProps) {
  const { pathname, search } = useLocation();

  if (useHasLeft()) {
    return (
      <Navigate replace to={signInPath(languageOf(params), { redirect: pathname + search })} />
    );
  }

  return (
    <>
      <SiteHeader>
        <HeaderAccount />
      </SiteHeader>
      <div className="lg:flex lg:items-start">
        <AppNav />
        <div className="min-w-0 grow max-lg:pb-20">
          <main id="main" className="min-h-svh px-4 py-10 sm:px-5">
            <Outlet />
          </main>
          <SiteFooter />
        </div>
      </div>
    </>
  );
}

const languageOf = ({ lang }: { lang?: string | undefined }) => languageFromParam(lang) ?? 'en';

/** Signed out while the page was open: here, in another tab, or because the session ended. */
function useHasLeft(): boolean {
  const isSignedIn = useHasSignedIn();
  const [wasSignedIn, setWasSignedIn] = useState(isSignedIn);
  if (isSignedIn && !wasSignedIn) setWasSignedIn(true);

  return wasSignedIn && !isSignedIn;
}
