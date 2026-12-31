import type { Money, PreviewStop, PublicPhoto, StopCategory } from '@samepins/shared';
import { Bed, Landmark, MapPin, Ticket, TrainFront, Utensils, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '~/components/ui/badge';
import { dayColour } from '~/components/ui/day-colour';
import { cn } from '~/lib/utils';
import { formatMoney } from '~/lib/format';
import { usePageLanguage } from '../use-page-language';
import { Photo } from './photo';

const CATEGORY_ICONS: Record<StopCategory, LucideIcon> = {
  sleep: Bed,
  eat: Utensils,
  see: Landmark,
  do: Ticket,
  transport: TrainFront,
  other: MapPin,
};

export interface StopCardProps {
  stop: PreviewStop;
  day: number;
  /** Of the guide's own texts. */
  language: string;
}

/** A stop everyone may see in full. */
export function StopCard({ stop, day, language }: StopCardProps) {
  const { t } = useTranslation('preview');
  const Icon = CATEGORY_ICONS[stop.category];

  return (
    <article className="overflow-hidden rounded-lg border bg-card text-card-foreground">
      <StopPhotos photos={stop.photos} name={stop.name} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span
            role="img"
            aria-label={t('itinerary.pin', { number: stop.number })}
            className={cn(
              'grid size-6 place-items-center rounded-full text-xs font-extrabold text-white',
              dayColour(day),
            )}
          >
            {stop.number}
          </span>
          <Icon aria-hidden="true" className="size-4.5" />
          {t(`categories.${stop.category}`)}
          <Badge>{t('itinerary.freeStop')}</Badge>
        </div>

        <h4 lang={language} className="text-lg">
          {stop.name}
        </h4>
        {stop.notes && (
          <p lang={language} className="max-w-prose text-sm whitespace-pre-line">
            {stop.notes}
          </p>
        )}
        {stop.price && <Price price={stop.price} />}
      </div>
    </article>
  );
}

function StopPhotos({ photos, name }: { photos: PublicPhoto[]; name: string }) {
  const { t } = useTranslation('preview');
  if (photos.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={t('itinerary.photos', { name })}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- So a keyboard can scroll it.
      tabIndex={0}
      className="flex snap-x gap-1.5 overflow-x-auto p-1.5"
    >
      {photos.map((photo) => (
        <Photo
          key={photo.thumbUrl}
          photo={photo}
          alt={t('itinerary.photo', { name })}
          sizes="192px"
          className="h-60 w-48 shrink-0 snap-start rounded-md object-cover"
        />
      ))}
    </div>
  );
}

function Price({ price }: { price: Money }) {
  const { t } = useTranslation('preview');
  const language = usePageLanguage();
  const { amountMinor, currency, eurCents } = price;
  if (amountMinor === 0) return <p className="font-semibold">{t('itinerary.noCost')}</p>;

  return (
    <p className="font-semibold">
      {formatMoney(amountMinor, currency, language)}{' '}
      <span className="text-sm font-normal text-muted-foreground">
        {currency !== 'EUR' && eurCents !== null && `≈ ${formatMoney(eurCents, 'EUR', language)} `}
        {t('itinerary.perPerson')}
      </span>
    </p>
  );
}
