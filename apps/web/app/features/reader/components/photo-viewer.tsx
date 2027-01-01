import type { GuidePhoto } from '@samepins/shared';
import { ChevronLeft, ChevronRight, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Photo } from '~/features/itinerary';

export interface PhotoViewerProps {
  photos: GuidePhoto[];
  /** Of the stop. */
  name: string;
  /** Which photo to open with. */
  start: number;
  onClose: () => void;
}

/** A stop's photos on the full screen, one at a time: swipe, or use the buttons. */
export function PhotoViewer({ photos, name, start, onClose }: PhotoViewerProps) {
  const { t } = useTranslation(['library', 'itinerary']);
  const dialog = useRef<HTMLDialogElement>(null);
  const row = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(start);

  const show = (next: number) => row.current?.children[next]?.scrollIntoView({ inline: 'center' });

  useEffect(() => {
    if (dialog.current?.open) return;

    dialog.current?.showModal();
    show(start);
  }, [start]);

  return (
    <dialog
      ref={dialog}
      aria-label={t('itinerary:photo', { name })}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-black text-white"
    >
      <ul
        ref={row}
        className="flex h-full snap-x snap-mandatory overflow-x-auto"
        onScroll={({ currentTarget: { scrollLeft, clientWidth } }) => {
          setIndex(Math.round(scrollLeft / clientWidth));
        }}
      >
        {photos.map((photo) => (
          <li key={photo.screenUrl} className="h-full w-full shrink-0 snap-center">
            <Photo
              photo={photo}
              alt={t('itinerary:photo', { name })}
              sizes="100vw"
              className="size-full object-contain"
            />
          </li>
        ))}
      </ul>

      <ViewerButton
        label={t('photos.close')}
        icon={X}
        className="top-[max(0.75rem,env(safe-area-inset-top))] right-3"
        onClick={() => dialog.current?.close()}
      />

      {photos.length > 1 && <PhotoSteps index={index} count={photos.length} onShow={show} />}
    </dialog>
  );
}

interface PhotoStepsProps {
  index: number;
  count: number;
  onShow: (index: number) => void;
}

function PhotoSteps({ index, count, onShow }: PhotoStepsProps) {
  const { t } = useTranslation('library');

  return (
    <>
      <ViewerButton
        label={t('photos.previous')}
        icon={ChevronLeft}
        className="bottom-3 left-3"
        isDisabled={index === 0}
        onClick={() => {
          onShow(index - 1);
        }}
      />
      <p
        aria-live="polite"
        className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm font-semibold"
      >
        {t('photos.position', { number: index + 1, count })}
      </p>
      <ViewerButton
        label={t('photos.next')}
        icon={ChevronRight}
        className="right-3 bottom-3"
        isDisabled={index === count - 1}
        onClick={() => {
          onShow(index + 1);
        }}
      />
    </>
  );
}

interface ViewerButtonProps {
  label: string;
  icon: LucideIcon;
  /** Where it is. */
  className: string;
  isDisabled?: boolean;
  onClick: () => void;
}

function ViewerButton({ label, icon: Icon, className, isDisabled, onClick }: ViewerButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={isDisabled}
      className={`absolute grid size-12 place-items-center rounded-full bg-black/60 disabled:opacity-40 ${className}`}
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="size-6" />
    </button>
  );
}
