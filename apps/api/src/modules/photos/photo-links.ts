import { photoKey, type PhotoFile } from '@samepins/shared';
import type { LinkSigner } from '../../integrations/cloudfront';

const HOUR_MS = 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * HOUR_MS;

const PERSONAL_HOURS = 12;

export interface PhotoUrls {
  thumbUrl: string;
  screenUrl: string;
}

/** Where a photo's files are, by who may open them (docs/backend/overview.md "Photo access"). */
export interface PhotoLinks {
  /** For everyone: a cover, or a photo of a free stop. */
  open: (photoId: string) => PhotoUrls;
  /** For one person, who is signed in: any photo of a guide they bought, or one of their own. */
  personal: (photoId: string) => PhotoUrls;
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
  const urlOf = (photoId: string, file: PhotoFile) =>
    new URL(photoKey(photoId, file), siteUrl).href;
  const signed = (photoId: string, file: PhotoFile, expiresAt: Date) =>
    signLink(urlOf(photoId, file), expiresAt);

  const both = (photoId: string, expiresAt: Date): PhotoUrls => ({
    thumbUrl: signed(photoId, 'thumb', expiresAt),
    screenUrl: signed(photoId, 'screen', expiresAt),
  });

  return {
    open: (photoId) => both(photoId, endOfNextWeek(now())),
    personal: (photoId) => both(photoId, hoursAfterThisOne(now())),
    shareImage: (photoId) => signed(photoId, 'share', endOfNextWeek(now())),
    blurred: (photoId) => urlOf(photoId, 'blur'),
  };
}

/**
 * The same moment for a whole week, so the links stay the same and browsers keep the photos. Always
 * at least a week away: CloudFront may show a page for 4 days after it was made.
 */
function endOfNextWeek(now: Date): Date {
  return new Date((Math.floor(now.getTime() / WEEK_MS) + 2) * WEEK_MS);
}

/**
 * Between 11 and 12 hours away, and the same moment for a whole hour: whoever opens the guide again
 * and again on a trip then doesn't download its photos each time.
 */
function hoursAfterThisOne(now: Date): Date {
  return new Date((Math.floor(now.getTime() / HOUR_MS) + PERSONAL_HOURS) * HOUR_MS);
}
