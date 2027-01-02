import { countrySchema, type Language, type Place } from '@samepins/shared';
import { z } from 'zod';
import { AppError } from '../../shared/errors';

const SEARCH = 'https://photon.komoot.io/api/';
const TIMEOUT_MS = 5000;
const MAX_PLACES = 8;

/** The names it has: in Spanish and Italian we ask for the English ones. */
const LANGUAGE: Record<Language, string> = { en: 'en', fr: 'fr', es: 'en', it: 'en' };

/** All it ever learns: nothing about who is asking. */
export interface PlaceQuery {
  text: string;
  language: Language;
  /** A rough area: places around it come first. */
  near?: Place['location'] | undefined;
}

export interface PlaceSearch {
  search: (query: PlaceQuery) => Promise<Place[]>;
}

const featureSchema = z.object({
  geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
  properties: z.object({
    osm_type: z.string(),
    osm_id: z.number(),
    /** `city` also for a town or a village. */
    type: z.string().optional(),
    name: z.string().optional(),
    street: z.string().optional(),
    housenumber: z.string().optional(),
    city: z.string().optional(),
    countrycode: z.string().optional(),
  }),
});

const answerSchema = z.object({ features: z.array(featureSchema) });

/**
 * Photon, a free search in the map of OpenStreetMap, run by Komoot for everyone with "fair use" and
 * no promise that it is up. When it is down we say so: a pin can be placed by hand.
 */
export const createPhoton = (): PlaceSearch => ({
  search: async (query) => {
    try {
      const response = await fetch(addressOf(query), { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) throw new Error(`Photon answered ${String(response.status)}`);

      return withoutRepeats(answerSchema.parse(await response.json()).features.flatMap(toPlace));
    } catch (cause) {
      throw new AppError(503, 'SERVICE_UNAVAILABLE', 'Places cannot be searched right now', {
        cause,
      });
    }
  },
});

function addressOf({ text, language, near }: PlaceQuery): URL {
  const url = new URL(SEARCH);
  url.search = new URLSearchParams({
    q: text,
    lang: LANGUAGE[language],
    limit: String(MAX_PLACES),
    ...(near && { lat: String(near.latitude), lon: String(near.longitude) }),
  }).toString();

  return url;
}

/** Its map can hold one place more than once. */
const withoutRepeats = (places: Place[]): Place[] => [
  ...new Map(places.map((place) => [place.placeRef, place])).values(),
];

/** Nothing for a place without a name or a country: a stop needs both. */
function toPlace({ geometry, properties }: z.infer<typeof featureSchema>): Place[] {
  const { street, housenumber, type } = properties;
  const name = properties.name ?? [street, housenumber].filter(Boolean).join(' ');
  const country = countrySchema.safeParse(properties.countrycode?.toUpperCase());
  if (!name || !country.success) return [];

  const [longitude, latitude] = geometry.coordinates;

  return [
    {
      name,
      city: properties.city ?? (type === 'city' ? name : null),
      country: country.data,
      location: { latitude, longitude },
      placeRef: `${properties.osm_type}${String(properties.osm_id)}`,
    },
  ];
}
