import type { FullGuide } from '@samepins/shared';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '~/lib/utils';
import { useFreshPhotos } from '../hooks/use-fresh-photos';
import { returnToMap, useReaderPlace } from '../hooks/use-reader-place';
import { ReaderDays } from './reader-days';
import { ReaderHeader } from './reader-header';
import { ReaderMap } from './reader-map';

export interface ReaderProps {
  guide: FullGuide;
  mapStyleUrl?: string | undefined;
}

/**
 * The map stays in view: on top on phones, where it can be folded away, and next to the days from
 * 1024 px on. `--map` is how much of a phone's screen it takes; on a low screen it scrolls away.
 */
export function Reader({ guide, mapStyleUrl }: ReaderProps) {
  const place = useReaderPlace(guide.days);
  const askForNewLinks = useFreshPhotos(guide.code);
  const [hasMap, setHasMap] = useState(true);

  return (
    <div
      onErrorCapture={askForNewLinks}
      className={cn(
        'lg:grid lg:grid-cols-[26rem_minmax(0,1fr)] lg:items-start lg:gap-x-8 lg:[--map:0rem]',
        hasMap ? '[--map:14rem] [@media(max-height:36rem)]:[--map:0rem]' : '[--map:0rem]',
      )}
    >
      <ReaderHeader guide={guide} />
      <ReaderMap days={guide.days} place={place} isShown={hasMap} styleUrl={mapStyleUrl} />
      <ReaderDays
        guide={guide}
        place={{
          ...place,
          chooseStop: (number) => {
            // At once: a folded map has no place to go to.
            flushSync(() => {
              setHasMap(true);
              place.chooseStop(number);
            });
            returnToMap();
          },
        }}
        hasMap={hasMap}
        onToggleMap={() => {
          setHasMap(!hasMap);
        }}
      />
    </div>
  );
}
