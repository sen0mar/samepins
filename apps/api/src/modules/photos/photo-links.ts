import type { LinkSigner } from '../../integrations/cloudfront';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Where a photo's files are, by who may open them (docs/backend/overview.md "Photo access"). */
export interface PhotoLinks {
  /** For everyone: a cover, or a photo of a free stop. */
  open: (photoId: string) => { thumbUrl: string; screenUrl: string };
  /** The cover as other sites show it in a link preview. */
  shareImage: (photoId: string) => string;
  /** The blurred copy, which needs no signature. */
  blurred: (photoId: string) => string;
}

export interface PhotoLinksDeps {
  siteUrl: string;
  /** Undefined on a laptop, where nobody checks signatures. */
  signLink?: LinkSigner | undefined;
  now?: () => Date;
}

export function createPhotoLinks({
  siteUrl,
  signLink = (url) => url,
  now = () => new Date(),
}: PhotoLinksDeps): PhotoLinks {
  const urlOf = (photoId: string, file: string) =>
    new URL(`/photos/${photoId}/${file}`, siteUrl).href;
  const openToAll = (photoId: string, file: string) =>
    signLink(urlOf(photoId, file), endOfNextWeek(now()));

  return {
    open: (photoId) => ({
      thumbUrl: openToAll(photoId, 'thumb.webp'),
      screenUrl: openToAll(photoId, 'screen.webp'),
    }),

    shareImage: (photoId) => openToAll(photoId, 'og.jpg'),

    blurred: (photoId) => urlOf(photoId, 'blur.webp'),
  };
}

/**
 * The same moment for a whole week, so the links stay the same and browsers keep the photos. Always
 * at least a week away: CloudFront may show a page for 4 days after it was made.
 */
function endOfNextWeek(now: Date): Date {
  return new Date((Math.floor(now.getTime() / WEEK_MS) + 2) * WEEK_MS);
}
