import type { GuidePreview, PreviewDay } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '~/components/ui/badge';
import { dayColour } from '~/components/ui/day-colour';
import { StopCard } from '~/features/itinerary';
import { cn } from '~/lib/utils';
import { HiddenStopsRow } from './hidden-stops-row';

/** The trip day by day: free stops in full, the others only as a number per city. */
export function Itinerary({ guide }: { guide: GuidePreview }) {
  const { t } = useTranslation('preview');
  const free = guide.days.reduce((sum, day) => sum + day.stops.length, 0);
  const hidden = guide.stopCount - free;

  return (
    <section aria-labelledby="days" className="flex flex-col gap-4">
      <div>
        <h2 id="days" className="text-xl">
          {t('itinerary.title')}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t('itinerary.free', { count: free })}
          {hidden > 0 && ` · ${t('itinerary.more', { count: hidden })}`}
        </p>
      </div>

      <ol className="flex flex-col gap-6">
        {guide.days.map((day) => (
          <li key={day.number}>
            <Day day={day} language={guide.language} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Day({ day, language }: { day: PreviewDay; language: string }) {
  const { t } = useTranslation(['preview', 'itinerary']);
  const cities = [...new Set([...day.stops, ...day.hidden].map(({ city }) => city))];
  const count = day.hidden.reduce((sum, group) => sum + group.count, day.stops.length);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3
          className={cn(
            'rounded-full px-2.5 py-1 text-sm font-extrabold text-white',
            dayColour(day.number),
          )}
        >
          {t('itinerary:day', { number: day.number })}
        </h3>
        <span className="font-semibold">{cities.join(' · ')}</span>
        <span className="text-sm text-muted-foreground">{t('itinerary:stops', { count })}</span>
      </div>

      {day.stops.map((stop) => (
        <StopCard
          key={stop.number}
          stop={stop}
          day={day.number}
          language={language}
          badge={<Badge>{t('itinerary.freeStop')}</Badge>}
        />
      ))}

      {day.hidden.map((group) => (
        <HiddenStopsRow key={group.city} group={group} isWholeDay={day.stops.length === 0} />
      ))}
    </div>
  );
}
