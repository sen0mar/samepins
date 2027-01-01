import { readerPath, type BoughtGuide } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { Photo } from '~/features/itinerary';
import { formatDate } from '~/lib/format';
import { localizedPath, usePageLanguage } from '~/lib/i18n';

/** A bought guide, and the way to read it. */
export function LibraryCard({ guide }: { guide: BoughtGuide }) {
  const { t } = useTranslation(['library', 'itinerary']);
  const language = usePageLanguage();
  const { title, cover, sellerName, lengthDays, boughtAt, isOnSale } = guide;

  return (
    <a
      href={localizedPath(language, readerPath(guide))}
      className="flex h-full flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm hover:shadow-md"
    >
      {cover && (
        <Photo photo={cover} alt="" sizes="320px" className="aspect-4/3 w-full object-cover" />
      )}

      <div className="flex flex-col gap-1 p-4">
        <h2 lang={guide.language} className="text-lg">
          {title}
        </h2>
        <p className="text-sm">
          {t('by', { name: sellerName })} · {t('itinerary:days', { count: lengthDays })}
        </p>
        <p className="text-sm text-muted-foreground">
          {t('bought', { date: formatDate(boughtAt, language) })}
        </p>
        {!isOnSale && <p className="text-sm font-semibold">{t('offSale')}</p>}
      </div>
    </a>
  );
}
