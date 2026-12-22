import type { Resources } from '@samepins/i18n';

// Typed translation keys: `t('status:up')` is checked against the English locale files.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common';
    resources: Resources;
  }
}
