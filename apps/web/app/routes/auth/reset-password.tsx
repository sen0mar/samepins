import { loadResources } from '@samepins/i18n';
import { useTranslation } from 'react-i18next';
import { ResetPasswordCard, useResetToken } from '~/features/auth';
import { languageFromParam, useResources } from '~/lib/i18n';
import { useInBrowser } from '~/lib/in-browser';
import { signInPath } from '~/lib/redirect';
import type { Route } from './+types/reset-password';

/** The same page for everybody: the token comes after a `#`, which only the browser sees. */
export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return { language, i18n: await loadResources(language, ['auth']) };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [
    { title: `${loaderData.i18n.auth.reset.title} · Samepins` },
    { name: 'robots', content: 'noindex' },
  ];
}

export default function ResetPassword({ loaderData }: Route.ComponentProps) {
  const { language, i18n } = loaderData;
  useResources(i18n);
  const { t } = useTranslation('auth');
  const token = useResetToken();
  const isInBrowser = useInBrowser();

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl">{t('reset.title')}</h1>
      {/* Before its code runs, a form would send the password in the address. */}
      <div className="min-h-96">
        {isInBrowser && (
          <ResetPasswordCard
            token={token}
            signInPath={signInPath(language)}
            forgotPath={signInPath(language, { forgot: true })}
          />
        )}
      </div>
    </div>
  );
}
