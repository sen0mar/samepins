import type { Language } from '@samepins/shared';
import { useTranslation } from 'react-i18next';

/** The language of the page around the guide; the guide's own texts have theirs. */
export const usePageLanguage = () => useTranslation().i18n.language as Language;
