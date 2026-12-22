import { NAMESPACES, loadResources } from '@samepins/i18n';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from '~/lib/i18n';

/** Wraps a component with every English namespace, as a page would provide them. */
export async function withI18n(ui: ReactNode): Promise<ReactNode> {
  const i18n = createI18n('en', await loadResources('en', NAMESPACES));

  return <I18nextProvider i18n={i18n}>{ui}</I18nextProvider>;
}
