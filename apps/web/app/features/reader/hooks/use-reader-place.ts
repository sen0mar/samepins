import type { GuideDay } from '@samepins/shared';
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** The part of the page that changes with the day. */
export const DAY_ID = 'day';

export const MAP_ID = 'map';

export const stopId = (number: number) => `stop-${String(number)}`;

/** Stays where it is, without asking again who is signed in. */
const SAME_PAGE = { replace: true, preventScrollReset: true, defaultShouldRevalidate: false };

export interface ReaderPlace {
  /** Undefined: the whole trip. */
  day: GuideDay | undefined;
  /** The number of the chosen stop. */
  stop: number | undefined;
  showDay: (number: number | undefined) => void;
  /** From the list: its pin stands out on the map. */
  chooseStop: (number: number) => void;
  /** From the map: the list goes to it, on its own day. */
  findStop: (number: number) => void;
}

/**
 * Where someone is in the guide. The day is in the address (`?day=2`): a phone forgets the page
 * while its owner is in Google Maps, and then opens it again on the same day.
 */
export function useReaderPlace(days: GuideDay[]): ReaderPlace {
  const wanted = Number(new URLSearchParams(useLocation().search).get('day'));
  const day = days.find(({ number }) => number === wanted);
  const navigate = useNavigate();
  const [stop, setStop] = useState<number>();
  /** A stop whose day isn't on the page yet. */
  const waiting = useRef<number>(undefined);

  useEffect(() => {
    if (waiting.current && scrollTo(stopId(waiting.current))) waiting.current = undefined;
  }, [day]);

  const goToDay = (number: number | undefined) =>
    void navigate(number ? `?day=${String(number)}` : '?', SAME_PAGE);

  return {
    day,
    stop,

    showDay: (number) => {
      waiting.current = undefined;
      setStop(undefined);
      goToDay(number);
      if (isScrolledPast(DAY_ID)) scrollTo(DAY_ID);
    },

    chooseStop: setStop,

    findStop: (number) => {
      setStop(number);
      if (scrollTo(stopId(number))) return;

      waiting.current = number;
      goToDay(days.find(({ stops }) => stops.some((one) => one.number === number))?.number);
    },
  };
}

/** For a low screen, where the map doesn't stay in view. */
export function returnToMap() {
  const map = document.getElementById(MAP_ID);
  if (map && map.getBoundingClientRect().bottom < 0) scrollTo(MAP_ID);
}

/** False when it isn't on the page. */
function scrollTo(id: string): boolean {
  const element = document.getElementById(id);
  element?.scrollIntoView({ block: 'start' });

  return element !== null;
}

/** Its top is under the map and the tabs, which stay in view. */
function isScrolledPast(id: string): boolean {
  const element = document.getElementById(id);
  if (!element) return false;

  return (
    element.getBoundingClientRect().top < parseFloat(getComputedStyle(element).scrollMarginTop)
  );
}
