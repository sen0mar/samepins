import type { Resources } from '@samepins/i18n';
import type { Language } from '@samepins/shared';
import { createInstance, type i18n as I18n } from 'i18next';
import { initReactI18next } from 'react-i18next';

/**
 * One i18next instance per page language, filled with the namespaces the server sent, so the
 * first render needs no request (docs/frontend/platform.md "i18n").
 */
export function createI18n(language: Language, resources: Partial<Resources>): I18n {
  const i18n = createInstance({
    lng: language,
    fallbackLng: false,
    defaultNS: 'common',
    ns: Object.keys(resources),
    resources: { [language]: resources },
    interpolation: { escapeValue: false }, // React escapes already
    initAsync: false,
  });

  void i18n.use(initReactI18next).init();

  return i18n;
}
