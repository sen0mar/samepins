import type { GuideDay } from '@samepins/shared';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { boundsOf } from '~/features/itinerary';
import { WorldMap, type MapView } from '~/features/map';
import { cn } from '~/lib/utils';
import { useFullScreen } from '../hooks/use-full-screen';
import { MAP_ID, type ReaderPlace } from '../hooks/use-reader-place';

/** A few streets: a day with one stop needs no more. */
const CLOSEST = 15;

export interface ReaderMapProps {
  days: GuideDay[];
  place: ReaderPlace;
  /** On phones it can be folded away. */
  isShown: boolean;
  styleUrl?: string | undefined;
}

/** Every stop as a numbered pin. It goes to a day when that opens; the list says the same in words. */
export function ReaderMap({ days, place, isShown, styleUrl }: ReaderMapProps) {
  const { t } = useTranslation('library');
  const { ref, isFullScreen, setIsFullScreen } = useFullScreen();
  const pins = useMemo(() => pinsOf(days), [days]);
  const dayNumber = place.day?.number;
  const view = useMemo(() => viewOf(pins, dayNumber), [pins, dayNumber]);

  if (pins.length === 0) return null;

  const Icon = isFullScreen ? Minimize2 : Maximize2;

  return (
    // Keeps its place in the page while the map is on the full screen.
    <div
      id={MAP_ID}
      className={cn(
        'sticky top-0 -mx-4 h-56 sm:-mx-5 lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mx-0 lg:h-[calc(100dvh-2rem)] [@media(max-height:36rem)]:max-lg:static',
        isFullScreen ? 'z-30' : 'z-10',
        !isShown && 'max-lg:hidden',
      )}
    >
      <section
        ref={ref}
        aria-label={t('reader.map')}
        className={isFullScreen ? 'fixed inset-0 z-30' : 'relative h-full'}
      >
        <WorldMap
          label={t('reader.map')}
          view={view}
          pins={pins}
          activeDay={dayNumber}
          selected={place.stop}
          onSelect={(number) => {
            setIsFullScreen(false);
            place.findStop(number);
          }}
          isFullScreen={isFullScreen}
          styleUrl={styleUrl}
          className={cn('h-full', !isFullScreen && 'border-y lg:rounded-lg lg:border')}
        />

        <button
          type="button"
          aria-label={t(isFullScreen ? 'reader.leaveFullScreen' : 'reader.fullScreen')}
          className="absolute top-2 right-2 grid size-11 place-items-center rounded-full border bg-card text-card-foreground shadow-md"
          onClick={() => {
            setIsFullScreen(!isFullScreen);
          }}
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      </section>
    </div>
  );
}

const pinsOf = (days: GuideDay[]) =>
  days.flatMap((day) =>
    day.stops.map(({ location, number }) => ({ ...location, number, day: day.number })),
  );

/** All pins of a day. The whole trip without a day, or on a day without stops. */
function viewOf(pins: ReturnType<typeof pinsOf>, day: number | undefined): MapView {
  const ofDay = pins.filter((pin) => pin.day === day);

  return { bounds: boundsOf(ofDay.length > 0 ? ofDay : pins), closest: CLOSEST };
}
