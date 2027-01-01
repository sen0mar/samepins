import type { BoughtGuide, FullGuide } from '@samepins/shared';
import { guidePhoto, guidePreview, guideStop } from './guide-preview';

const { code, slug, title, summary, language, countries, travelMonth, travelYear, budget, cover } =
  guidePreview();

const facts = { code, slug, title, summary, language, countries, travelMonth, travelYear, budget };

/** A guide as the API gives it to its buyer. */
export const fullGuide = (change: Partial<FullGuide> = {}): FullGuide => ({
  ...facts,
  lengthDays: 3,
  cover,
  sellerName: 'Maya',
  generalTips: 'Get an IC card at the airport.',
  budgetTips: 'Eat at the station.',
  days: [
    {
      number: 1,
      title: 'Temples and alleys',
      notes: 'Start early.',
      stops: [
        guideStop({}),
        guideStop({ number: 2, name: 'Omoide Yokocho', category: 'eat', photos: [] }),
      ],
    },
    {
      number: 2,
      title: null,
      notes: null,
      stops: [
        guideStop({
          number: 3,
          name: 'Fushimi Inari',
          city: 'Kyoto',
          location: { latitude: 34.9671, longitude: 135.7727 },
          photos: [guidePhoto],
        }),
      ],
    },
    { number: 3, title: 'Rest', notes: null, stops: [] },
  ],
  ...change,
});

export const boughtGuide = (change: Partial<BoughtGuide> = {}): BoughtGuide => ({
  code,
  slug,
  title,
  language,
  cover,
  lengthDays: 3,
  sellerName: 'Maya',
  boughtAt: '2027-01-01T12:00:00.000Z',
  isOnSale: true,
  ...change,
});
