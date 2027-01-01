import type { GuidePhoto } from '@samepins/shared';
import { useTranslation } from 'react-i18next';
import { Photo } from '~/features/itinerary';

export interface CoverProps {
  title: string;
  /** Of the title. */
  language: string;
  photo: GuidePhoto | null;
}

/** The cover photo with the title on it, from edge to edge on a phone. */
export function Cover({ title, language, photo }: CoverProps) {
  const { t } = useTranslation('preview');

  return (
    <div className="relative -mx-4 -mt-10 flex h-107 items-end overflow-hidden bg-[#2b1b5a] text-white sm:mx-0 sm:mt-0 sm:rounded-lg">
      {photo && (
        <Photo
          photo={photo}
          alt={t('cover.photo', { title })}
          sizes="(min-width: 1120px) 1080px, 100vw"
          isFirst
          className="absolute inset-0 size-full object-cover"
        />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/50 via-35% to-transparent to-75%" />
      <h1
        lang={language}
        className="relative max-w-[20ch] px-5 pb-6 text-3xl text-balance sm:px-8 sm:pb-9 sm:text-4xl"
      >
        {title}
      </h1>
    </div>
  );
}
