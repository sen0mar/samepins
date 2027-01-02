import { CURRENCIES } from '../../constants/currencies';
import { GUIDE_LIMITS, STOP_CATEGORIES, TRAVEL_STYLES } from '../../constants/guides';
import { countrySchema } from '../../schemas/country';
import { locationSchema } from '../../schemas/location';
import { optionalTextSchema, textSchema, uniqueListSchema } from '../../schemas/text';
import { z } from '../../zod';

// What the editor sends. Each change is saved by itself: what is left out stays as it is.

export const titleSchema = z
  .string()
  .trim()
  .min(GUIDE_LIMITS.title.min)
  .max(GUIDE_LIMITS.title.max);

const { travelYear } = GUIDE_LIMITS;

const currencySchema = z.enum(CURRENCIES);

export const factsPatchSchema = z
  .object({
    title: titleSchema.nullable(),
    summary: optionalTextSchema(GUIDE_LIMITS.summary),
    generalTips: optionalTextSchema(GUIDE_LIMITS.generalTips),
    budgetTips: optionalTextSchema(GUIDE_LIMITS.budgetTips),
    countries: uniqueListSchema(countrySchema, GUIDE_LIMITS.countries),
    travelMonth: z.number().int().min(1).max(12).nullable(),
    travelYear: z.number().int().min(travelYear.min).max(travelYear.max).nullable(),
    styles: uniqueListSchema(z.enum(TRAVEL_STYLES), GUIDE_LIMITS.styles),
    budget: z
      .object({ amountMinor: z.number().int().positive(), currency: currencySchema })
      .nullable(),
    /** One of their own photos, once it is ready. */
    coverPhotoId: z.uuid().nullable(),
  })
  .partial();

export type FactsPatch = z.infer<typeof factsPatchSchema>;

export const dayInputSchema = z
  .object({
    title: optionalTextSchema(GUIDE_LIMITS.dayTitle),
    notes: optionalTextSchema(GUIDE_LIMITS.dayNotes),
  })
  .partial();

export type DayInput = z.infer<typeof dayInputSchema>;

const stopExtrasSchema = z
  .object({
    notes: optionalTextSchema(GUIDE_LIMITS.stopNotes),
    price: z.object({ amountMinor: z.number().int().min(0), currency: currencySchema }).nullable(),
    /** An "18+ place". It can't be a preview stop, so this takes it out of the preview. */
    isAdult: z.boolean(),
    /** From the place search. A new pin without one has none. */
    placeRef: textSchema(GUIDE_LIMITS.placeRef).nullable(),
    /** The pin is where this photo was taken. We then forget that place: it has done its work. */
    pinFromPhotoId: z.uuid(),
  })
  .partial();

export const stopInputSchema = stopExtrasSchema.extend({
  name: textSchema(GUIDE_LIMITS.stopName),
  location: locationSchema,
  city: textSchema(GUIDE_LIMITS.city),
  country: countrySchema,
  category: z.enum(STOP_CATEGORIES),
});

export type StopInput = z.infer<typeof stopInputSchema>;

export const stopPatchSchema = stopInputSchema
  .extend({
    /** Moves it to another day: at its end, unless `position` says where. */
    dayId: z.uuid(),
    /** Its place in the day, from 1 on. */
    position: z.number().int().min(1).max(GUIDE_LIMITS.stopsPerDay),
  })
  .partial();

export type StopPatch = z.infer<typeof stopPatchSchema>;
