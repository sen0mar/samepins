import { loadResources } from '@samepins/i18n';
import { languageFromParam } from '~/lib/i18n';
import { serverConfig } from '~/lib/server/config.server';
import type { Route } from './+types/account';

export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return {
    language,
    siteKey: serverConfig().TURNSTILE_SITE_KEY,
    i18n: await loadResources(language, ['auth']),
  };
}

export function headers(): Record<string, string> {
  return {};
}

export function meta(args: Route.MetaArgs): object[] {
  throw new Error(`not implemented: ${Object.keys(args).join()}`);
}

export default function Account(props: Route.ComponentProps): null {
  throw new Error(`not implemented: ${Object.keys(props).join()}`);
}
