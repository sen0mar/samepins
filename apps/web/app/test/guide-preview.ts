import type { GuidePreview, HiddenStops, GuideStop, GuidePhoto } from '@samepins/shared';

/** A grey square, so that stories and tests ask for no file. */
const GREY = 'data:image/gif;base64,R0lGODlhAQABAIAAAISEhAAAACwAAAAAAQABAAACAkQBADs=';

export const guidePhoto: GuidePhoto = {
  thumbUrl: `${GREY}#thumb`,
  screenUrl: `${GREY}#screen`,
  width: 1600,
  height: 1200,
  blurData: null,
};

export const guideStop = (change: Partial<GuideStop>): GuideStop => ({
  number: 1,
  name: 'Senso-ji at 6 am',
  notes: 'Go before 7 and you get the whole temple to yourself.',
  category: 'see',
  city: 'Tokyo',
  location: { latitude: 35.7148, longitude: 139.7967 },
  price: { amountMinor: 0, currency: 'JPY', eurCents: 0 },
  photos: [guidePhoto, { ...guidePhoto, thumbUrl: `${GREY}#second` }],
  ...change,
});

const hidden = (city: string, count: number, area: HiddenStops['area']) => ({
  city,
  count,
  area,
  blurredPhotos: [{ blurData: GREY, blurUrl: `https://samepins.test/${city}/blur.webp` }],
});

/** A guide as the API gives it to someone who hasn't bought it. */
export const guidePreview = (change: Partial<GuidePreview> = {}): GuidePreview => ({
  code: 'JapanTrip9',
  slug: '9-days-in-japan-on-a-budget',
  title: '9 days in Japan on a budget',
  summary: 'My first Japan trip, done cheap but not sad.',
  language: 'en',
  priceCents: 800,
  isAdult: false,
  countries: ['JP'],
  travelMonth: 4,
  travelYear: 2026,
  lengthDays: 9,
  styles: ['food', 'backpacking'],
  budget: { amountMinor: 190_000, currency: 'JPY', eurCents: 120_000 },
  hasBudgetTips: true,
  cover: guidePhoto,
  shareImageUrl: 'https://samepins.test/og.jpg',
  seller: { handle: 'maya.travels', displayName: 'Maya', sellerType: 'private' },
  stopCount: 8,
  days: [
    {
      number: 1,
      stops: [
        guideStop({}),
        guideStop({
          number: 2,
          name: 'Omoide Yokocho',
          notes: null,
          category: 'eat',
          price: { amountMinor: 2500, currency: 'JPY', eurCents: 1600 },
          photos: [],
        }),
      ],
      hidden: [hidden('Tokyo', 2, { latitude: 35.7, longitude: 139.75 })],
    },
    {
      number: 2,
      stops: [],
      hidden: [
        hidden('Kyoto', 3, { latitude: 35, longitude: 135.75 }),
        hidden('Nara', 1, { latitude: 34.7, longitude: 135.8 }),
      ],
    },
  ],
  ...change,
});
