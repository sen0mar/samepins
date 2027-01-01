import type { GuideStop } from '@samepins/shared';
import { ExternalLink, MapPin } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';
import { StopCard } from '~/features/itinerary';
import { googleMapsLink } from '../google-maps-link';
import { PhotoViewer } from './photo-viewer';

export interface ReaderStopProps {
  stop: GuideStop;
  day: number;
  /** Of the guide's own texts. */
  language: string;
  onShowOnMap: () => void;
}

/** A stop with its way there, and its photos on the full screen. */
export function ReaderStop({ stop, day, language, onShowOnMap }: ReaderStopProps) {
  const { t } = useTranslation('library');
  const [openPhoto, setOpenPhoto] = useState<number>();

  return (
    <>
      <StopCard stop={stop} day={day} language={language} heading="h3" onOpenPhoto={setOpenPhoto}>
        <div className="-mx-3 mt-1 flex flex-wrap">
          <Button variant="ghost" size="compact" onClick={onShowOnMap}>
            <MapPin aria-hidden="true" className="size-4" />
            {t('reader.showOnMap')}
            <span className="sr-only">: {stop.name}</span>
          </Button>
          <Button asChild variant="ghost" size="compact">
            <a href={googleMapsLink(stop.location)} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden="true" className="size-4" />
              {t('reader.openInMaps')}
              <span className="sr-only">: {stop.name}</span>
            </a>
          </Button>
        </div>
      </StopCard>

      {openPhoto !== undefined && (
        <PhotoViewer
          photos={stop.photos}
          name={stop.name}
          start={openPhoto}
          onClose={() => {
            setOpenPhoto(undefined);
          }}
        />
      )}
    </>
  );
}
