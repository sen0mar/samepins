import { loadResources } from '@samepins/i18n';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PasswordSection } from '~/features/auth';
import { languageFromParam, localizedPath, useResources } from '~/lib/i18n';
import { serverConfig } from '~/lib/server/config.server';
import { meQuery } from '~/lib/session';
import type { Route } from './+types/account-settings';

export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';
  const { common, auth } = await loadResources(language, ['common', 'auth']);

  return {
    language,
    siteKey: serverConfig().TURNSTILE_SITE_KEY,
    title: common.account.label,
    i18n: { auth },
  };
}

export function headers() {
  return { 'Cache-Control': 'private, no-store' };
}

export function meta({ loaderData }: Route.MetaArgs) {
  return [{ title: `${loaderData.title} · Samepins` }, { name: 'robots', content: 'noindex' }];
}

/** The account settings. So far only the password; the profile and deletion join with their steps. */
export default function Account({ loaderData }: Route.ComponentProps) {
  const { language, siteKey, i18n } = loaderData;
  useResources(i18n);
  const { t } = useTranslation();
  const { data: me } = useQuery(meQuery);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <div>
        <h1 className="text-2xl">{t('account.label')}</h1>
        <p className="wrap-anywhere text-muted-foreground">{me?.email}</p>
      </div>
      <a href={localizedPath(language, '/sell')} className="font-semibold text-primary underline">
        {t('account.sell')}
      </a>
      {me && !me.isDemo && (
        <PasswordSection email={me.email} language={language} siteKey={siteKey} />
      )}
    </div>
  );
}
