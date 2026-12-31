import type { PreviewDay } from '@samepins/shared';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { WorldMap, type MapView } from '~/features/map';

/** Half the size of a hidden area: a city, more or less. */
const AREA_KM = 5;

/** Zooming in further would show streets around a place we only know roughly. */
const CLOSEST = 13;

export interface TripMapProps {
  days: PreviewDay[];
  styleUrl?: string | undefined;
}

/** The free stops as exact pins, and the hidden ones as areas. The list below says the same. */
export function TripMap({ days, styleUrl }: TripMapProps) {
  const { t } = useTranslation('preview');
  const marks = useMemo(() => marksOf(days), [days]);

  return (
    <section aria-labelledby="map" className="flex flex-col gap-3">
      <div>
        <h2 id="map" className="text-xl">
          {t('map.title')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('map.body')}</p>
      </div>

      <WorldMap
        label={t('map.label')}
        maxZoom={CLOSEST}
        styleUrl={styleUrl}
        className="h-72 rounded-lg border"
        {...marks}
      />

      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="size-4 shrink-0 rounded-full bg-day-1" />
          {t('map.exact')}
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="size-4 shrink-0 rounded-full border-2 border-dashed border-map-area bg-map-area/16"
          />
          {t('map.area')}
        </li>
      </ul>
    </section>
  );
}

/** One area per place, however many days are spent there. */
function marksOf(days: PreviewDay[]) {
  const pins = days.flatMap((day) =>
    day.stops.map((stop) => ({ ...stop.location, number: stop.number, day: day.number })),
  );
  const places = days.flatMap((day) => day.hidden).map(({ area }) => area);
  const areas = [
    ...new Map(places.map((place) => [Object.values(place).join(), place])).values(),
  ].map((place) => ({ ...place, radiusKm: AREA_KM }));

  return { pins, areas, view: viewOf([...pins, ...areas]) };
}

function viewOf(places: { latitude: number; longitude: number }[]): MapView {
  const latitudes = places.map(({ latitude }) => latitude);
  const longitudes = places.map(({ longitude }) => longitude);

  return {
    bounds: [
      Math.min(...longitudes),
      Math.min(...latitudes),
      Math.max(...longitudes),
      Math.max(...latitudes),
    ],
  };
}
