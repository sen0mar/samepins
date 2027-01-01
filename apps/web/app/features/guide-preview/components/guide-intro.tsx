import type { GuidePreview } from '@samepins/shared';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '~/components/ui/badge';
import { TripFacts } from '~/features/itinerary';
import { usePageLanguage } from '~/lib/i18n';

/** Who sells it, what it is, and the seller's own summary. */
export function GuideIntro({ guide }: { guide: GuidePreview }) {
  const { t } = useTranslation('preview');
  const language = usePageLanguage();
  const guideLanguage = new Intl.DisplayNames(language, { type: 'language' }).of(guide.language);

  return (
    <section aria-label={t('facts.label')} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">@{guide.seller.handle}</span>
        <Badge>
          <Languages aria-hidden="true" className="size-4" />
          <span className="sr-only">{t('facts.language')}: </span>
          {guideLanguage}
        </Badge>
        {guide.isAdult && <Badge variant="adult">{t('facts.adult')}</Badge>}
      </div>

      <TripFacts trip={guide} budgetNote={guide.hasBudgetTips ? t('facts.tips') : undefined} />

      {guide.styles.length > 0 && (
        <ul aria-label={t('styles.label')} className="flex flex-wrap gap-2">
          {guide.styles.map((style) => (
            <li key={style} className="rounded-full border bg-card px-3 py-1 text-sm font-semibold">
              {t(`styles.${style}`)}
            </li>
          ))}
        </ul>
      )}

      <p lang={guide.language} className="max-w-prose whitespace-pre-line">
        {guide.summary}
      </p>
    </section>
  );
}
