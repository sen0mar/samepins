import { data } from 'react-router';
import { languageFromParam } from './language';

/** A layout's loader: an unknown language prefix (`/de`, `/en`) is a 404, never another language's page. */
export function checkLanguage({ params }: { params: { lang?: string | undefined } }): null {
  if (!languageFromParam(params.lang)) throw data('Not found', { status: 404 });

  return null;
}
