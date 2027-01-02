import { PHOTO_CONTENT_TYPES } from '@samepins/shared';
import { useId, useState, type ChangeEvent, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '~/lib/utils';
import { MAX_MEGABYTES } from './max-megabytes';

/** An iPhone turns its own photos into JPEGs when a page asks for these. */
const ACCEPT = PHOTO_CONTENT_TYPES.join(',');

export interface PhotoPickerProps {
  onAdd: (files: readonly File[]) => void;
  disabled: boolean;
}

/** A button that opens the photos, and a place to drop them. */
export function PhotoPicker({ onAdd, disabled }: PhotoPickerProps) {
  const { t } = useTranslation('photos');
  const [isOver, setIsOver] = useState(false);
  const hint = useId();

  const over = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(!disabled);
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setIsOver(false);
    if (!disabled) onAdd([...event.dataTransfer.files]);
  };

  return (
    <div
      role="group"
      aria-label={t('add')}
      onDragOver={over}
      onDragLeave={() => {
        setIsOver(false);
      }}
      onDrop={drop}
      className={cn(
        'grid justify-items-center gap-3 rounded-lg border-2 border-dashed border-input p-5 text-center',
        isOver && 'bg-accent',
      )}
    >
      <PickButton onAdd={onAdd} disabled={disabled} hint={hint} />

      <p aria-hidden="true" className="hidden text-sm text-muted-foreground md:block">
        {t('drop')}
      </p>

      <div id={hint} className="grid gap-1 text-sm text-muted-foreground">
        <p>{t('limits', { megabytes: MAX_MEGABYTES })}</p>
        <p>{t('place')}</p>
      </div>
    </div>
  );
}

function PickButton({ onAdd, disabled, hint }: PhotoPickerProps & { hint: string }) {
  const { t } = useTranslation('photos');

  const pick = ({ currentTarget }: ChangeEvent<HTMLInputElement>) => {
    onAdd([...(currentTarget.files ?? [])]);
    // The same photo can be picked again after it was removed.
    currentTarget.value = '';
  };

  return (
    <label
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center rounded-full bg-secondary px-5 py-2 text-sm font-semibold text-secondary-foreground focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-ring hover:bg-accent',
        disabled && 'pointer-events-none opacity-60',
      )}
    >
      {t('add')}
      <input
        type="file"
        multiple
        accept={ACCEPT}
        disabled={disabled}
        onChange={pick}
        aria-describedby={hint}
        className="sr-only"
      />
    </label>
  );
}
