import type { PublicPhoto } from '@samepins/shared';
import type { ComponentProps } from 'react';

const THUMB_WIDTH = 480;

export interface PhotoProps extends Pick<ComponentProps<'img'>, 'className'> {
  photo: PublicPhoto;
  alt: string;
  /** How wide it is on the page, so the browser takes the right file. */
  sizes: string;
  /** At the top of the page: loads first. The others wait until they come near. */
  isFirst?: boolean;
}

/** A photo in the size that fits. The addresses come from the API: never build one here. */
export function Photo({ photo, alt, sizes, isFirst = false, className }: PhotoProps) {
  return (
    <img
      src={photo.screenUrl}
      srcSet={`${photo.thumbUrl} ${String(THUMB_WIDTH)}w, ${photo.screenUrl} ${String(photo.width)}w`}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={alt}
      loading={isFirst ? 'eager' : 'lazy'}
      fetchPriority={isFirst ? 'high' : 'auto'}
      className={className}
    />
  );
}
