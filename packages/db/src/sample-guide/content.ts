import type { Location } from '../schema';
import type { SamplePhoto } from './photos';

export interface SampleStop {
  name: string;
  category: 'eat' | 'see' | 'do' | 'transport';
  notes: string;
  city: string;
  location: Location;
  priceCents?: number;
  /** Everyone sees this stop in full. */
  isPreview?: true;
  photo?: SamplePhoto;
}

export interface SampleDay {
  title: string;
  stops: SampleStop[];
}

/**
 * A made-up trip to real public places, until real ones exist. This repository is public: a real
 * guide here would give away what its buyers pay for.
 */
export const SAMPLE_GUIDE = {
  code: 'SampLeLsbn',
  language: 'en',
  priceCents: 800,
  title: 'Sample: 3 days in Lisbon and Sintra',
  summary:
    'This is a sample guide, made up to show how Samepins works. The places are real; the trip, the notes and the prices are examples, and the pictures are drawings. Three easy days: viewpoints and trams, a morning by the river in Belém, then palaces in the hills of Sintra and the sunset at the western edge of Europe.',
  generalTips:
    'Example tip: wear shoes with grip, because the pavement is polished stone and the hills are steep.',
  budgetTips:
    'Example tip: have your big meal at lunch, when many places have a cheaper menu of the day.',
  coverPhoto: 'tram',
  countries: ['PT'],
  travelMonth: 5,
  travelYear: 2026,
  styles: ['city', 'food', 'culture'],
  budgetEurCents: 33_000,
} as const;

export const SAMPLE_DAYS: SampleDay[] = [
  {
    title: 'Hills and trams',
    stops: [
      {
        name: 'Miradouro da Senhora do Monte',
        category: 'see',
        notes:
          'Start at the highest viewpoint of the old town, before the heat. You see the castle, the river and the red bridge at once.',
        city: 'Lisbon',
        location: { latitude: 38.71915, longitude: -9.13275 },
        priceCents: 0,
        isPreview: true,
        photo: 'view',
      },
      {
        name: 'Castelo de São Jorge',
        category: 'see',
        notes: 'Walk the walls first, then sit in the shade of the pines.',
        city: 'Lisbon',
        location: { latitude: 38.71391, longitude: -9.13348 },
        priceCents: 1500,
        photo: 'castle',
      },
      {
        name: 'Mercado da Ribeira',
        category: 'eat',
        notes: 'Share two or three plates from different counters.',
        city: 'Lisbon',
        location: { latitude: 38.70697, longitude: -9.14586 },
        priceCents: 1800,
        photo: 'market',
      },
    ],
  },
  {
    title: 'By the river in Belém',
    stops: [
      {
        name: 'Pastéis de Belém',
        category: 'eat',
        notes:
          'Custard tarts, still warm. Skip the line for takeaway and look for a table inside: there are many rooms.',
        city: 'Lisbon',
        location: { latitude: 38.69751, longitude: -9.20323 },
        priceCents: 450,
        isPreview: true,
        photo: 'tarts',
      },
      {
        name: 'Mosteiro dos Jerónimos',
        category: 'see',
        notes: 'The cloister is the part to pay for. Go right after opening.',
        city: 'Lisbon',
        location: { latitude: 38.69789, longitude: -9.20671 },
        priceCents: 1800,
        photo: 'monastery',
      },
    ],
  },
  {
    title: 'Sintra and the ocean',
    stops: [
      {
        name: 'Palácio da Pena',
        category: 'see',
        notes: 'Book the first time slot and walk up through the park.',
        city: 'Sintra',
        location: { latitude: 38.78759, longitude: -9.39061 },
        priceCents: 2000,
        photo: 'palace',
      },
      {
        name: 'Quinta da Regaleira',
        category: 'do',
        notes: 'Go down the spiral well early, before the queue forms.',
        city: 'Sintra',
        location: { latitude: 38.79632, longitude: -9.39603 },
        priceCents: 1500,
      },
      {
        name: 'Cabo da Roca',
        category: 'see',
        notes:
          'The westernmost point of mainland Europe. Take the bus from Sintra, bring a jacket and stay for the sunset.',
        city: 'Colares',
        location: { latitude: 38.78045, longitude: -9.49893 },
        priceCents: 0,
        isPreview: true,
        photo: 'cape',
      },
    ],
  },
];
