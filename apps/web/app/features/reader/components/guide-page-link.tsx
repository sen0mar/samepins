import { useTranslation } from 'react-i18next';
import { localizedPath, usePageLanguage } from '~/lib/i18n';

/** To the public page of a guide, where it can be bought. */
export function GuidePageLink({ code }: { code: string }) {
  const { t } = useTranslation('library');
  const language = usePageLanguage();

  return (
    <a
      href={localizedPath(language, `/g/${code}`)}
      className="font-semibold text-primary underline"
    >
      {t('notYours.link')}
    </a>
  );
}
