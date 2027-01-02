import { useTranslation } from 'react-i18next';
import { usePlaceUploads, type PlaceUploadsOptions } from '../hooks/use-place-uploads';
import type { UploadItem } from '../upload/upload-queue';
import { PhotoPicker } from './photo-picker';
import { UploadRow } from './upload-row';

/**
 * Adds photos to one place, such as a stop, and shows how each is doing. The page owns the queue
 * (`useUploadQueue`) and needs the texts `photos` and `errors`.
 */
export function PhotoUploads({ queue, place, room }: PlaceUploadsOptions) {
  const { t } = useTranslation('photos');
  const { items, isOnline, add, fitted } = usePlaceUploads({ queue, place, room });

  return (
    <div className="grid gap-4">
      <PhotoPicker onAdd={add} disabled={room <= 0} />

      {/* Said aloud when a photo is done, not at each percent. */}
      <div role="status" className="grid gap-1 text-sm empty:hidden">
        {!isOnline && <p className="font-semibold">{t('offline')}</p>}
        {fitted !== undefined && <p>{t('noRoom', { count: fitted })}</p>}
        {room <= 0 && <p>{t('full')}</p>}
        {items.length > 0 && <Summary items={items} />}
      </div>

      {items.length > 0 && (
        <ul aria-label={t('list')} className="grid gap-4">
          {items.map((item) => (
            <UploadRow
              key={item.key}
              item={item}
              onRetry={() => {
                queue.retry(item.key);
              }}
              onRemove={() => {
                queue.remove(item.key);
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function Summary({ items }: { items: readonly UploadItem[] }) {
  const { t } = useTranslation('photos');
  const count = (step: UploadItem['state']['step']) =>
    items.filter(({ state }) => state.step === step).length;

  const ready = count('ready');
  const failed = count('failed');
  const total = items.length;

  return (
    <p>
      {failed > 0 ? t('summaryFailed', { ready, total, failed }) : t('summary', { ready, total })}
    </p>
  );
}
