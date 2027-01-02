import { GUIDE_LIMITS } from '../constants/guides';
import { countrySchema } from '../schemas/country';
import { languageSchema } from '../schemas/language';
import { locationSchema } from '../schemas/location';
import { z } from '../zod';
import { defineContract } from './contract';

const placeSchema = z.object({
  name: z.string(),
  /** Null when the map doesn't know: the seller types it. */
  city: z.string().nullable(),
  country: countrySchema,
  location: locationSchema,
  /** What the search service calls it, to keep with the stop. */
  placeRef: z.string().max(GUIDE_LIMITS.placeRef),
});

export type Place = z.infer<typeof placeSchema>;

/** `41.4,2.17`: latitude, then longitude. */
const nearSchema = z
  .string()
  .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/)
  .transform((text) => {
    const [latitude, longitude] = text.split(',').map(Number);

    return { latitude, longitude };
  })
  .pipe(locationSchema);

/** For when someone presses Search or Enter, never for each letter: the service behind it is free. */
export const searchPlaces = defineContract({
  method: 'get',
  path: '/api/v1/places/search',
  auth: 'user',
  summary: 'Find a place on the map by its name',
  query: z.object({
    q: z.string().trim().min(2).max(100),
    lang: languageSchema,
    /** Places around here come first. */
    near: nearSchema.optional(),
  }),
  response: z.object({ places: z.array(placeSchema) }).meta({ id: 'Places' }),
});
