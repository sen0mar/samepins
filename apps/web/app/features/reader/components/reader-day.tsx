import type { GuideDay } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { stopId, type ReaderPlace } from '../hooks/use-reader-place';
import { ReaderStop } from './reader-stop';

export interface ReaderDayProps {
  day: GuideDay;
  /** Of the guide's own texts. */
  language: string;
  place: ReaderPlace;
}

/** One day: what the seller says about it, and its stops in order. */
export function ReaderDay({ day, language, place }: ReaderDayProps) {
  const { t } = useTranslation(['library', 'itinerary']);

  return (
    <div className="flex flex-col gap-4">
      <h2 lang={day.title ? language : undefined} className="text-xl">
        {day.title ?? t('itinerary:day', { number: day.number })}
      </h2>
      {day.notes && (
        <p lang={language} className="max-w-prose whitespace-pre-line">
          {day.notes}
        </p>
      )}
      {day.stops.length === 0 && <p className="text-muted-foreground">{t('reader.noStops')}</p>}

      <ol className="flex flex-col gap-4">
        {day.stops.map((stop) => (
          <li
            key={stop.number}
            id={stopId(stop.number)}
            aria-current={stop.number === place.stop ? 'true' : undefined}
            className="scroll-mt-[calc(var(--map)+5rem)] rounded-lg aria-[current=true]:ring-3 aria-[current=true]:ring-ring"
          >
            <ReaderStop
              stop={stop}
              day={day.number}
              language={language}
              onShowOnMap={() => {
                place.chooseStop(stop.number);
              }}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
