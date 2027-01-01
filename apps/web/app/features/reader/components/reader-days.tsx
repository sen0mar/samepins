import type { FullGuide, GuideDay } from '@samepins/shared';
import { Map as MapIcon } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { dayColour } from '~/components/ui/day-colour';
import { cn } from '~/lib/utils';
import { DAY_ID, type ReaderPlace } from '../hooks/use-reader-place';
import { ReaderDay } from './reader-day';
import { TripOverview } from './trip-overview';

const TRIP = 'trip';

const TAB = 'min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold hover:bg-accent';

export interface ReaderDaysProps {
  guide: FullGuide;
  place: ReaderPlace;
  hasMap: boolean;
  onToggleMap: () => void;
}

/** A tab for the whole trip and one for each day, always in view, and what is in the open one. */
export function ReaderDays({ guide, place, hasMap, onToggleMap }: ReaderDaysProps) {
  const { t } = useTranslation('library');
  const { day, showDay } = place;
  const value = day ? String(day.number) : TRIP;

  return (
    <Tabs.Root
      value={value}
      onValueChange={(next) => {
        showDay(next === TRIP ? undefined : Number(next));
      }}
    >
      <div className="sticky top-(--map) z-10 -mx-4 flex items-center gap-1 border-b bg-background px-4 py-2 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0">
        <DayTabs days={guide.days} active={day?.number} />

        <button
          type="button"
          aria-label={t(hasMap ? 'reader.hideMap' : 'reader.showMap')}
          aria-expanded={hasMap}
          className="grid size-11 shrink-0 place-items-center rounded-full border bg-card lg:hidden"
          onClick={onToggleMap}
        >
          <MapIcon aria-hidden="true" className="size-5" />
        </button>
      </div>

      <Tabs.Content value={value}>
        <div id={DAY_ID} className="scroll-mt-[calc(var(--map)+4.5rem)] pt-5">
          {day ? (
            <ReaderDay day={day} language={guide.language} place={place} />
          ) : (
            <TripOverview guide={guide} />
          )}
        </div>
      </Tabs.Content>
    </Tabs.Root>
  );
}

interface DayTabsProps {
  days: GuideDay[];
  /** Undefined: the whole trip. */
  active: number | undefined;
}

function DayTabs({ days, active }: DayTabsProps) {
  const { t } = useTranslation(['library', 'itinerary']);
  const list = useRef<HTMLDivElement>(null);

  // A pin or the address can open a day whose tab is out of sight.
  useEffect(() => {
    if (list.current) scrollToActive(list.current);
  }, [active]);

  return (
    <Tabs.List
      ref={list}
      aria-label={t('reader.days')}
      className="flex min-w-0 grow gap-1 overflow-x-auto overscroll-x-contain p-1"
    >
      <Tabs.Trigger
        value={TRIP}
        className={cn(TAB, 'data-[state=active]:bg-foreground data-[state=active]:text-background')}
      >
        {t('reader.wholeTrip')}
      </Tabs.Trigger>
      {days.map(({ number }) => (
        <Tabs.Trigger
          key={number}
          value={String(number)}
          className={cn(TAB, number === active && ['text-white', dayColour(number)])}
        >
          {t('itinerary:day', { number })}
        </Tabs.Trigger>
      ))}
    </Tabs.List>
  );
}

/** Only sideways: `scrollIntoView` could move the page too. */
function scrollToActive(list: HTMLElement) {
  const tab = list.querySelector<HTMLElement>('[data-state=active]');
  if (!tab) return;

  const room = list.clientWidth - tab.offsetWidth;
  list.scrollLeft = tab.offsetLeft - list.offsetLeft - room / 2;
}
