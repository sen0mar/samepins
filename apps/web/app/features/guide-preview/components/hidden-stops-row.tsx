import type { HiddenStops } from '@samepins/shared';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface HiddenStopsRowProps {
  group: HiddenStops;
  /** Nothing of this day is free to see. */
  isWholeDay: boolean;
}

/** Stops in one city that only buyers see: how many, and their blurred photos. */
export function HiddenStopsRow({ group, isWholeDay }: HiddenStopsRowProps) {
  const { t } = useTranslation(['preview', 'itinerary']);
  const { city, count, blurredPhotos } = group;

  return (
    <div className="flex items-center gap-3 rounded-lg border-2 border-dashed border-input bg-muted p-3">
      <div aria-hidden="true" className="flex -space-x-3.5">
        {blurredPhotos.map(({ blurData, blurUrl }) => (
          <img
            key={blurUrl}
            src={blurData ?? blurUrl}
            alt=""
            loading="lazy"
            className="h-13.5 w-11 rounded-md border-2 border-muted object-cover"
          />
        ))}
      </div>

      <p className="flex min-w-0 grow flex-col text-sm">
        <strong className="text-base">
          {isWholeDay
            ? `${city} · ${t('itinerary:stops', { count })}`
            : t('itinerary.moreIn', { count, city })}
        </strong>
        <span className="text-muted-foreground">{t('itinerary.unlocks')}</span>
      </p>

      <Lock aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </div>
  );
}
