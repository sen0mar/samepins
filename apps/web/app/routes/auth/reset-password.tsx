import { loadResources } from '@samepins/i18n';
import { languageFromParam } from '~/lib/i18n';
import type { Route } from './+types/reset-password';

export async function loader({ params }: Route.LoaderArgs) {
  const language = languageFromParam(params.lang) ?? 'en';

  return { language, i18n: await loadResources(language, ['auth']) };
}

export function headers(): Record<string, string> {
  return {};
}

export function meta(args: Route.MetaArgs): object[] {
  throw new Error(`not implemented: ${Object.keys(args).join()}`);
}

export default function ResetPassword(props: Route.ComponentProps): null {
  throw new Error(`not implemented: ${Object.keys(props).join()}`);
}
