import type { Money, GuideStop, StopCategory } from '@samepins/shared';
import { Bed, Landmark, MapPin, Ticket, TrainFront, Utensils, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { dayColour } from '~/components/ui/day-colour';
import { cn } from '~/lib/utils';
import { formatMoney } from '~/lib/format';
import { usePageLanguage } from '~/lib/i18n';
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
  stop: GuideStop;
  day: number;
  /** Of the guide's own texts. */
  language: string;
  /** One level below the heading of its day. */
  heading?: 'h3' | 'h4';
  badge?: ReactNode;
  /** What can be done with the stop. */
  children?: ReactNode;
  /** Makes the photos buttons, which tell their place in the row. */
  onOpenPhoto?: (index: number) => void;
}

/** A stop in full: a free one for everyone, or any stop for who bought the guide. */
export function StopCard(props: StopCardProps) {
  const { stop, day, language, heading: Heading = 'h4', badge, children, onOpenPhoto } = props;
  const { t } = useTranslation('itinerary');
  const Icon = CATEGORY_ICONS[stop.category];

  return (
    <article className="overflow-hidden rounded-lg border bg-card text-card-foreground">
      <StopPhotos stop={stop} onOpen={onOpenPhoto} />

      <div className="flex flex-col gap-2 p-4">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span
            role="img"
            aria-label={t('pin', { number: stop.number })}
            className={cn(
              'grid size-6 place-items-center rounded-full text-xs font-extrabold text-white',
              dayColour(day),
            )}
          >
            {stop.number}
          </span>
          <Icon aria-hidden="true" className="size-4.5" />
          {t(`categories.${stop.category}`)}
          {badge}
        </div>

        <Heading lang={language} className="text-lg">
          {stop.name}
        </Heading>
        {stop.notes && (
          <p lang={language} className="max-w-prose text-sm whitespace-pre-line">
            {stop.notes}
          </p>
        )}
        {stop.price && <Price price={stop.price} />}
        {children}
      </div>
    </article>
  );
}

interface StopPhotosProps {
  stop: GuideStop;
  onOpen: StopCardProps['onOpenPhoto'];
}

function StopPhotos({ stop: { photos, name }, onOpen }: StopPhotosProps) {
  const { t } = useTranslation('itinerary');
  if (photos.length === 0) return null;

  return (
    <div
      role="region"
      aria-label={t('photos', { name })}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- So a keyboard can scroll it.
      tabIndex={0}
      className="flex snap-x gap-1.5 overflow-x-auto p-1.5"
    >
      {photos.map((photo, index) => {
        const image = (
          <Photo
            key={photo.thumbUrl}
            photo={photo}
            alt={t('photo', { name })}
            sizes="192px"
            className="h-60 w-48 shrink-0 snap-start rounded-md object-cover"
          />
        );
        if (!onOpen) return image;

        return (
          <button
            key={photo.thumbUrl}
            type="button"
            aria-haspopup="dialog"
            aria-label={t('openPhoto', { number: index + 1, name })}
            className="shrink-0 cursor-zoom-in snap-start rounded-md"
            onClick={() => {
              onOpen(index);
            }}
          >
            {image}
          </button>
        );
      })}
    </div>
  );
}

function Price({ price }: { price: Money }) {
  const { t } = useTranslation('itinerary');
  const language = usePageLanguage();
  const { amountMinor, currency, eurCents } = price;
  if (amountMinor === 0) return <p className="font-semibold">{t('noCost')}</p>;

  return (
    <p className="font-semibold">
      {formatMoney(amountMinor, currency, language)}{' '}
      <span className="text-sm font-normal text-muted-foreground">
        {currency !== 'EUR' && eurCents !== null && `≈ ${formatMoney(eurCents, 'EUR', language)} `}
        {t('perPerson')}
      </span>
    </p>
  );
}
