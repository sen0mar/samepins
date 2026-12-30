import { loadResources } from '@samepins/i18n';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation } from 'react-router';
import { ForgotPasswordCard, SignInCard } from '~/features/auth';
import { languageFromParam, localizedPath, useResources } from '~/lib/i18n';
import { useInBrowser } from '~/lib/in-browser';
import { sameSitePath, signInPath } from '~/lib/redirect';
import { serverConfig } from '~/lib/server/config.server';
import { meQuery, useHasSignedIn } from '~/lib/session';
import type { Route } from './+types/sign-in';

/** The same page for everybody: who is signed in is only known in the browser. */
export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return {
    language,
    siteKey: serverConfig().TURNSTILE_SITE_KEY,
    i18n: await loadResources(language, ['auth']),
  };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.i18n.auth.title} · Samepins` },
    { name: 'robots', content: 'noindex' },
  ];
}

export default function SignIn({ loaderData }: Route.ComponentProps) {
  const { language, siteKey, i18n } = loaderData;
  useResources(i18n);
  const { t } = useTranslation('auth');
  const search = new URLSearchParams(useLocation().search);
  const isInBrowser = useInBrowser();
  const { data: me } = useQuery({ ...meQuery, enabled: useHasSignedIn() });

  const redirect = search.get('redirect');
  const isForgotten = search.has('forgot');

  // Just signed in, or already was: on to where they wanted to go.
  if (me && !isForgotten) {
    const target = sameSitePath(redirect, localizedPath(language, '/'));

    return <Navigate replace to={target} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{isForgotten ? t('forgot.title') : t('title')}</h1>
      {/* Before its code runs, a form would send the password in the address. */}
      <div className="min-h-96">
        {isInBrowser && isForgotten && (
          <ForgotPasswordCard
            language={language}
            siteKey={siteKey}
            signInPath={signInPath(language, { redirect })}
          />
        )}
        {isInBrowser && !isForgotten && (
          <SignInCard
            language={language}
            siteKey={siteKey}
            forgotPath={signInPath(language, { redirect, forgot: true })}
          />
        )}
      </div>
    </div>
  );
}
