import type { Resources } from '@samepins/i18n';
import { useTranslation } from 'react-i18next';

/** Adds a route's namespaces (from its loader) to the page's i18n instance before it renders. */
export function useResources(resources: Partial<Resources>): void {
  const { i18n } = useTranslation();

  for (const [namespace, bundle] of Object.entries(resources)) {
    if (!i18n.hasResourceBundle(i18n.language, namespace)) {
      i18n.addResourceBundle(i18n.language, namespace, bundle);
    }
  }
}
