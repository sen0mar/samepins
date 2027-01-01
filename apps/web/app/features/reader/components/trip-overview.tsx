import type { FullGuide } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { TripFacts } from '~/features/itinerary';

/** The trip as a whole: its facts, what the seller says about it, and their tips. */
export function TripOverview({ guide }: { guide: FullGuide }) {
  const { t } = useTranslation('library');

  const texts = [
    { title: t('reader.about'), body: guide.summary },
    { title: t('reader.generalTips'), body: guide.generalTips },
    { title: t('reader.budgetTips'), body: guide.budgetTips },
  ];

  return (
    <div className="flex flex-col gap-6">
      <TripFacts trip={guide} />

      {texts.map(
        ({ title, body }) =>
          body && (
            <section key={title} aria-label={title} className="flex flex-col gap-2">
              <h2 className="text-xl">{title}</h2>
              <p lang={guide.language} className="max-w-prose whitespace-pre-line">
                {body}
              </p>
            </section>
          ),
      )}
    </div>
  );
}
