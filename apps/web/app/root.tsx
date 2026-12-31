import fontUrl from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2?url';
import { loadResources } from '@samepins/i18n';
import { QueryClientProvider } from '@tanstack/react-query';
import { useMemo, useState, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from 'react-router';
import stylesheet from './app.css?url';
import { ErrorPage } from './components/layout/error-page';
import { useNonce } from './lib/csp';
import { useErrorAttributes } from './lib/error-tracking';
import { createI18n, languageFromParam } from './lib/i18n';
import { mapStyleOnPage } from './lib/map-style-on-page';
import { browserQueryClient, createQueryClient } from './lib/query-client';
import { serverConfig } from './lib/server/config.server';
import { THEME_SCRIPT } from './lib/theme';
import type { Route } from './+types/root';

export const links: Route.LinksFunction = () => [
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'preload', href: fontUrl, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: stylesheet },
];

/** The page language and the namespaces every page uses; the same code runs in the browser. */
async function loadRoot({ params }: Route.LoaderArgs | Route.ClientLoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return { language, i18n: await loadResources(language, ['common', 'errors']) };
}

export const loader = async (args: Route.LoaderArgs) => ({
  ...(await loadRoot(args)),
  mapStyleUrl: serverConfig().MAP_STYLE_URL,
});

export const clientLoader = async (args: Route.ClientLoaderArgs) => ({
  ...(await loadRoot(args)),
  mapStyleUrl: mapStyleOnPage(),
});

/** `<html lang>`, the theme script before first paint, and React Router's scripts. */
export function Layout({ children }: { children: ReactNode }) {
  const data = useRouteLoaderData<typeof loader>('root');
  const nonce = useNonce();

  return (
    <html
      lang={data?.language ?? 'en'}
      {...useErrorAttributes()}
      data-map-style={data?.mapStyleUrl}
      suppressHydrationWarning
    >
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <script
          nonce={nonce}
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** The i18n and TanStack Query providers around every page. */
function Providers({
  data,
  children,
}: {
  data: Route.ComponentProps['loaderData'];
  children: ReactNode;
}) {
  const i18n = useMemo(() => createI18n(data.language, data.i18n), [data]);
  const [queryClient] = useState(() =>
    typeof window === 'undefined' ? createQueryClient() : browserQueryClient,
  );

  return (
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </I18nextProvider>
  );
}

export default function App({ loaderData }: Route.ComponentProps) {
  return (
    <Providers data={loaderData}>
      <Outlet />
    </Providers>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const data = useRouteLoaderData<typeof loader>('root');

  if (!data) return <p>Something went wrong.</p>;

  return (
    <Providers data={data}>
      <ErrorPage error={error} />
    </Providers>
  );
}
