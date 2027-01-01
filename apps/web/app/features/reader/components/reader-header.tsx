import type { FullGuide } from '@samepins/shared';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { localizedPath, usePageLanguage } from '~/lib/i18n';

export function ReaderHeader({ guide }: { guide: FullGuide }) {
  const { t } = useTranslation('library');
  const language = usePageLanguage();

  return (
    <header className="mb-5 flex flex-col items-start gap-1">
      <a
        href={localizedPath(language, '/library')}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('title')}
      </a>
      <h1 lang={guide.language} className="text-2xl text-balance">
        {guide.title}
      </h1>
      <p className="text-muted-foreground">{t('by', { name: guide.sellerName })}</p>
    </header>
  );
}
